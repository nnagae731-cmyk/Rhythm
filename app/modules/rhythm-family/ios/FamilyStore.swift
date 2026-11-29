import CloudKit
import Foundation
import UIKit

public actor FamilyStore: CKSyncEngineDelegate {
  public static let shared = FamilyStore()
  static let containerID = "iCloud.app.rhythm.daily.family"
  static let changed = Notification.Name("RhythmFamilyChanged")
  private let container = CKContainer(identifier: containerID)
  private var user: String?
  private var archive = FamilyArchive()
  private var file: URL?
  private var engines: [String: CKSyncEngine] = [:]
  private var healthy = true
  private var syncTask: Task<Void, Error>?
  private var syncTaskID: UUID?
  private var syncRevision = 0
  private var generation = 0
  private var admissionReservation: UUID?
  private var admissionIssue: String?
#if DEBUG
  private var qaAutomaticSync = true
  private var performanceEnabled = false
  private var syncTimingStarts: [String: TimeInterval] = [:]
  private var qaConflicts = 0
  private var qaPermissionFailures = 0
#endif

  private func engineConfiguration(_ scope: String, checkpoint: CKSyncEngine.State.Serialization?) -> CKSyncEngine.Configuration {
    var config = CKSyncEngine.Configuration(database: database(scope), stateSerialization: checkpoint, delegate: self)
#if DEBUG
    config.automaticallySync = qaAutomaticSync
#endif
    return config
  }

  private func database(_ scope: String) -> CKDatabase { scope == "private" ? container.privateCloudDatabase : container.sharedCloudDatabase }
  private func commit(notify: Bool = true, trace: String? = nil, _ body: (inout FamilyArchive) throws -> Void) throws {
    guard healthy, let file else { throw familyError("Sharing storage is unavailable") }
    var next = archive
    try body(&next)
    let encodingStart = ProcessInfo.processInfo.systemUptime
    let bytes = try JSONEncoder().encode(next)
    sharingTiming(trace, "local_serialize", encodingStart)
    let diskStart = ProcessInfo.processInfo.systemUptime
    try bytes.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    sharingTiming(trace, "local_atomic_write", diskStart)
    archive = next
    if notify { NotificationCenter.default.post(name: Self.changed, object: nil) }
  }
  private func sharingTiming(_ trace: String?, _ stage: String, _ start: TimeInterval) {
#if DEBUG
    if let trace { NSLog("[RhythmSharingPerf] trace=%@ stage=%@ durationMs=%.2f", trace, stage, (ProcessInfo.processInfo.systemUptime - start) * 1000) }
#endif
  }
  func prepare() async throws {
    guard try await container.accountStatus() == .available else { throw familyError("iCloud unavailable") }
    let identity = try await container.userRecordID().recordName
    if user == identity, !engines.isEmpty { guard healthy else { throw familyError("Sharing storage failed") }; return }
    await invalidate()
    let base = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("RhythmFamily", isDirectory: true)
    try FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
    var excluded = base
    var values = URLResourceValues(); values.isExcludedFromBackup = true
    try excluded.setResourceValues(values)
    let location = base.appendingPathComponent(familyHash(identity) + ".json")
    let existing: FamilyArchive
    if FileManager.default.fileExists(atPath: location.path) {
      existing = try JSONDecoder().decode(FamilyArchive.self, from: Data(contentsOf: location))
      guard existing.version == 1 else { throw familyError("Unsupported family cache") }
      // Corrupt caches fail closed, never silently discard a durable outbox.
      for data in existing.records.values { _ = try unarchiveRecord(data) }
      for p in existing.pending.values { if let data = p.record { _ = try unarchiveRecord(data) } }
    } else { existing = FamilyArchive() }
    user = identity; archive = existing; file = location; healthy = true
    for scope in ["private", "shared"] {
      let config = engineConfiguration(scope, checkpoint: archive.checkpoints[scope])
      engines[scope] = CKSyncEngine(config)
    }
    // Reconcile durable outbox even if the process stopped before stateUpdate.
    for p in archive.pending.values { enqueue(p) }
    for a in archive.zoneDeletes.values { engines[a.scope]?.state.add(pendingDatabaseChanges: [.deleteZone(a.id.zoneID)]) }
    UserDefaults.standard.set(true, forKey: "rhythm-family-used-v1")
    await MainActor.run { UIApplication.shared.registerForRemoteNotifications() }
  }
  func invalidate() async {
    generation += 1
    syncTask?.cancel(); syncTask = nil; syncTaskID = nil
    let old = Array(engines.values)
    engines = [:]; user = nil; file = nil; archive = FamilyArchive(); healthy = true
    admissionReservation = nil; admissionIssue = nil
#if DEBUG
    qaAutomaticSync = true; qaConflicts = 0; qaPermissionFailures = 0
    syncTimingStarts = [:]
#endif
    // Never await cancellation inside the engine's own delegate callback.
    for engine in old { Task { await engine.cancelOperations() } }
    NotificationCenter.default.post(name: Self.changed, object: nil)
  }
  func resumeIfUsed() async {
    guard UserDefaults.standard.bool(forKey: "rhythm-family-used-v1") else { return }
    do { try await prepare(); try await sync() } catch { log(error) }
  }
  private func enqueue(_ p: FamilyPending) {
    engines[p.address.scope]?.state.add(pendingRecordZoneChanges: [p.kind == "leave" ? .deleteRecord(p.address.id) : .saveRecord(p.address.id)])
  }
  private func cached(_ address: FamilyAddress) throws -> CKRecord {
    guard let data = archive.records[address.key] else { throw familyError("Family record is not cached; sync first") }
    return try unarchiveRecord(data)
  }
  private func group(_ address: FamilyAddress, writing: Bool = false) throws -> CKRecord {
    let r = try cached(address)
    guard r.recordType == "FamilyGroup", (r["isDeleted"] as? NSNumber)?.intValue != 1,
          !archive.zoneDeletes.values.contains(where: { $0.sameZone(address) }),
          !archive.pending.values.contains(where: { $0.kind == "leave" && $0.address.sameZone(address) }) else { throw familyError("Group is unavailable") }
    guard let access = archive.access[address.key], access.status == "accepted",
          ["readOnly", "readWrite"].contains(access.permission),
          access.role == (address.scope == "private" ? "owner" : "participant") else { throw familyError("No verified family access") }
    if writing && access.permission != "readWrite" { throw familyError("Family is read-only") }
    return r
  }
  private func ownerGroup(_ address: FamilyAddress) throws -> CKRecord {
    guard address.scope == "private", archive.access[address.key]?.role == "owner" else { throw familyError("Only verified owner may manage share") }
    return try group(address, writing: true)
  }
  // Product limits are client-side admission rules, NOT CloudKit ACLs. The
  // caller's ownerLimit comes from the app's existing StoreKit entitlement;
  // it never grants access to another user's group or changes CKShare roles.
  private func reserveAdmission() throws -> UUID {
    guard admissionReservation == nil else { throw familyError("Another admission is being checked") }
    let id = UUID(); admissionReservation = id; return id
  }
  private func releaseAdmission(_ id: UUID) { if admissionReservation == id { admissionReservation = nil } }
  private func rejectAdmission(_ issue: String) throws -> Never {
    admissionIssue = issue
    NotificationCenter.default.post(name: Self.changed, object: nil)
    throw NSError(domain: "RhythmFamilyAdmission", code: issue == "limitReached" ? 1 : issue == "premiumRequired" ? 2 : 3)
  }
  private func checkAdmission(ownerLimit: Int? = nil, existingGroup: FamilyAddress? = nil) async throws -> Bool {
    let gen = generation
    if !archive.zoneDeletes.isEmpty || archive.pending.values.contains(where: { $0.kind == "leave" }) { try rejectAdmission("checking") }
    var total = Set<String>(), owned = Set<String>()
    for scope in ["private", "shared"] {
      let zones = try await database(scope).allRecordZones()
      guard gen == generation else { throw familyError("Account changed") }
      for zone in zones where zone.zoneID.zoneName.hasPrefix("rhythm-family-") {
        let id = CKRecord.ID(recordName: "group", zoneID: zone.zoneID)
        do {
          let root = try await database(scope).record(for: id)
          guard gen == generation else { throw familyError("Account changed") }
          guard root.recordType == "FamilyGroup" else { throw familyError("Unrecognized group root") }
          guard let shareID = root.share?.recordID else { continue }
          guard let share = try await database(scope).record(for: shareID) as? CKShare else { throw familyError("Unrecognized group share") }
          guard gen == generation else { throw familyError("Account changed") }
          guard share.publicPermission == .none else { throw familyError("Public sharing is not allowed") }
          guard let participant = share.currentUserParticipant, participant.acceptanceStatus == .accepted,
                participant.role == (scope == "private" ? .owner : .privateUser) else { continue }
          let key = FamilyAddress(scope: scope, id: id).key
          total.insert(key); if participant.role == .owner { owned.insert(key) }
        } catch let error as CKError where error.code == .unknownItem || error.code == .zoneNotFound {
          // Orphan zone from an interrupted initial creation is not membership.
          continue
        }
      }
    }
    guard gen == generation else { throw familyError("Account changed") }
    if let existingGroup, total.contains(existingGroup.key) { admissionIssue = nil; return true }
    if total.count >= 5 { try rejectAdmission("limitReached") }
    if let ownerLimit, owned.count >= ownerLimit { try rejectAdmission(ownerLimit == 1 ? "premiumRequired" : "limitReached") }
    admissionIssue = nil
    return false
  }
  private func verifyAccess(_ address: FamilyAddress) async throws {
    guard archive.zoneDeletes[address.key] == nil,
          !archive.pending.values.contains(where: { $0.kind == "leave" && $0.address.sameZone(address) }) else { return }
    let root = try cached(address)
    guard root.recordType == "FamilyGroup" else { throw familyError("Not a group") }
    let gen = generation
    do {
      let fresh = try await database(address.scope).record(for: address.id)
      guard let shareID = fresh.share?.recordID, let share = try await database(address.scope).record(for: shareID) as? CKShare,
            share.publicPermission == .none,
            let participant = share.currentUserParticipant, participant.acceptanceStatus == .accepted,
            participant.role == (address.scope == "private" ? .owner : .privateUser),
            [CKShare.ParticipantPermission.readOnly, .readWrite].contains(participant.permission) else { throw familyError("Share no longer accessible") }
      guard gen == generation else { throw familyError("Account changed") }
      let access = FamilyAccess(group: address, role: address.scope == "private" ? "owner" : "participant", permission: participant.permission == .readWrite ? "readWrite" : "readOnly", status: "accepted", checkedAt: Date().timeIntervalSince1970 * 1000)
      if access.permission == "readOnly", archive.pending.values.contains(where: { $0.kind == "save" && $0.address.sameZone(address) }) {
        try purge(address.id.zoneID, scope: address.scope)
        try commit { $0.access[address.key] = access }
        try await resetEngine(address.scope) // Refetch server values, not unauthorized optimistic edits.
        return
      }
      let old = archive.access[address.key]
      try commit(notify: old?.status != access.status || old?.permission != access.permission) { $0.access[address.key] = access }
    } catch {
      guard gen == generation else { throw familyError("Account changed") }
      let code = (error as? CKError)?.code
      if address.scope == "shared" && (code == .permissionFailure || code == .unknownItem || code == .zoneNotFound || (error as NSError).domain == "RhythmFamily") {
        try purge(address.id.zoneID, scope: address.scope); throw error
      }
      // Only a known network outage may use previously verified offline access.
      // Unknown/authentication/service errors must not be interpreted as approval.
      if code == .networkUnavailable || code == .networkFailure { _ = try group(address); return }
      try commit { $0.access[address.key]?.permission = "none"; $0.syncStates[address.key] = FamilySyncState(record: address, state: "failed", errorCode: code?.rawValue ?? -1) }
      throw error
    }
  }
  private func refreshAccess() async {
    let groups = archive.addresses.values.filter { $0.recordName == "group" }
    for a in groups { do { try await verifyAccess(a) } catch { log(error) } }
  }
  private func put(_ record: CKRecord, scope: String, trace: String? = nil) throws {
    let archiveStart = ProcessInfo.processInfo.systemUptime
    let a = FamilyAddress(scope: scope, id: record.recordID), data = try archiveRecord(record)
    sharingTiming(trace, "record_archive", archiveStart)
    let p = FamilyPending(address: a, kind: "save", record: data, mutationId: record["mutationId"] as? String ?? "")
    // Record + durable outbox + pending status are in the SAME atomic write.
    try commit(trace: trace) { $0.records[a.key] = data; $0.addresses[a.key] = a; $0.pending[a.key] = p; $0.syncStates[a.key] = FamilySyncState(record: a, state: "pending") }
    let enqueueStart = ProcessInfo.processInfo.systemUptime
    enqueue(p)
    sharingTiming(trace, "outbox_enqueue", enqueueStart)
  }
  private func purge(_ zone: CKRecordZone.ID, scope: String) throws {
    let keys = archive.addresses.filter { $0.value.scope == scope && $0.value.id.zoneID == zone }.map(\.key)
    let pending = archive.pending.values.filter { $0.address.scope == scope && $0.address.id.zoneID == zone }
    try commit { next in
      for k in keys { next.records[k] = nil; next.addresses[k] = nil }
      for p in pending { next.pending[p.address.key] = nil }
      next.zoneDeletes = next.zoneDeletes.filter { !($0.value.scope == scope && $0.value.id.zoneID == zone) }
      next.syncStates = next.syncStates.filter { !($0.value.record.scope == scope && $0.value.record.id.zoneID == zone) }
      let group = FamilyAddress(scope: scope, id: CKRecord.ID(recordName: "group", zoneID: zone))
      let prior = next.access[group.key]
      let status = ["left", "stopped"].contains(prior?.status ?? "") ? prior!.status : "revoked"
      next.access[group.key] = FamilyAccess(group: group, role: prior?.role ?? (scope == "private" ? "owner" : "participant"), permission: "none", status: status, checkedAt: Date().timeIntervalSince1970 * 1000)
    }
    engines[scope]?.state.remove(pendingRecordZoneChanges: pending.map { $0.kind == "leave" ? .deleteRecord($0.address.id) : .saveRecord($0.address.id) })
    engines[scope]?.state.remove(pendingDatabaseChanges: [.deleteZone(zone)])
  }
  private func memberID(_ identity: String, in zone: CKRecordZone.ID) -> CKRecord.ID { CKRecord.ID(recordName: "member-" + familyHash(identity), zoneID: zone) }
  private func saveProfile(_ root: CKRecord, scope: String, name: String, color: String, memberIdentity: String? = nil) throws -> FamilyAddress {
    guard let user, name.count <= 100, color.range(of: "^#[0-9a-fA-F]{6}$", options: .regularExpression) != nil else { throw familyError("Invalid member profile") }
    let identity = memberIdentity ?? user
    let id = memberID(identity, in: root.recordID.zoneID), a = FamilyAddress(scope: scope, id: id)
    let r = (try? cached(a)) ?? CKRecord(recordType: "FamilyMember", recordID: id)
    r.parent = CKRecord.Reference(recordID: root.recordID, action: .none)
    r["userId"] = identity as CKRecordValue; r["displayName"] = name as CKRecordValue; r["color"] = color as CKRecordValue
    stampFamilyRecord(r); try put(r, scope: scope); return a
  }
  private func ensureProfile(_ root: CKRecord, scope: String) throws {
    guard let user else { throw familyError("No sharing account") }
    let a = FamilyAddress(scope: scope, id: memberID(user, in: root.recordID.zoneID))
    if archive.records[a.key] == nil {
      // Empty name means "not entered". Stable generated color is stored once,
      // not an invented participant or a hard-coded member palette/index.
      _ = try saveProfile(root, scope: scope, name: "", color: "#" + String(familyHash(user).prefix(6)))
    }
  }
  func execute(_ operation: String, args: [String: Any]) async throws -> Any {
    var trace: String?
#if DEBUG
    if let candidate = args["_traceId"] as? String, candidate.range(of: "^share-[0-9]+-[0-9]+$", options: .regularExpression) != nil { trace = candidate; performanceEnabled = true }
#endif
    let nativeStart = ProcessInfo.processInfo.systemUptime
    defer { sharingTiming(trace, "native_api", nativeStart) }
    if operation == "availability" {
      return ["available": (try? await container.accountStatus()) == .available, "localItemCommitVersion": 1, "groupAdmissionVersion": 1, "groupMetadataVersion": 1]
    }
    let prepareStart = ProcessInfo.processInfo.systemUptime
    do { try await prepare() } catch {
      if (try? await container.accountStatus()) != .available { return ["unavailable": true] }
      throw error
    }
    sharingTiming(trace, "account_prepare", prepareStart)
    let requestGeneration = generation
    if operation == "commitItem", args["userId"] as? String != user { throw familyError("Account changed") }
    let permissionStart = ProcessInfo.processInfo.systemUptime
    if operation == "snapshot" { await refreshAccess() }
    if let raw = args["group"] { try await verifyAccess(FamilyAddress.parse(raw)) }
    sharingTiming(trace, "permission_ckshare", permissionStart)
    guard requestGeneration == generation else { throw familyError("Account changed") }
    switch operation {
#if DEBUG
    case "debugSetAutomaticSync":
      guard let enabled = args["enabled"] as? Bool else { throw familyError("Invalid QA setting") }
      qaAutomaticSync = enabled
      for engine in Array(engines.values) {
        await engine.cancelOperations()
        guard requestGeneration == generation else { throw familyError("Account changed") }
      }
      for scope in ["private", "shared"] {
        engines[scope] = CKSyncEngine(engineConfiguration(scope, checkpoint: archive.checkpoints[scope]))
      }
      for p in archive.pending.values { enqueue(p) }
      for a in archive.zoneDeletes.values { engines[a.scope]?.state.add(pendingDatabaseChanges: [.deleteZone(a.id.zoneID)]) }
      return ["automaticallySync": enabled]
    case "debugSendPending":
      // No prefetch: lets real CloudKit recordChangeTag conflicts be observed.
      for engine in Array(engines.values) {
        try await engine.sendChanges()
        guard requestGeneration == generation else { throw familyError("Account changed") }
      }
      return ["conflicts": qaConflicts, "permissionFailures": qaPermissionFailures]
    case "debugDiagnostics":
      return ["conflicts": qaConflicts, "permissionFailures": qaPermissionFailures, "automaticallySync": qaAutomaticSync]
    case "debugProbeReadOnlyWrite":
      return try await probeReadOnlyWrite(FamilyAddress.parse(args["group"]))
    case "debugProbeShareAuthority":
      return try await probeShareAuthority(FamilyAddress.parse(args["group"]), kind: args["kind"] as? String ?? "", confirmation: args["confirmation"] as? String ?? "")
    case "debugProbeUninvitedAcceptance":
      return try await probeUninvitedAcceptance(args["url"] as? String ?? "", confirmation: args["confirmation"] as? String ?? "")
#endif
    case "initialize": return ["available": true]
    case "snapshot": return try snapshot()
    case "sync": try await sync(); return true
    case "createGroup":
      guard let name = args["name"] as? String, !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, name.count <= 100,
            let display = args["displayName"] as? String, !display.isEmpty, display.count <= 100,
            let color = args["color"] as? String, color.range(of: "^#[0-9a-fA-F]{6}$", options: .regularExpression) != nil, let user else { throw familyError("Invalid group") }
      let reservation = try reserveAdmission(); defer { releaseAdmission(reservation) }
      let ownerLimit = (args["ownerLimit"] as? NSNumber)?.intValue ?? 1
      guard [1, 5].contains(ownerLimit) else { throw familyError("Invalid owner creation limit") }
      do { _ = try await checkAdmission(ownerLimit: ownerLimit) }
      catch let error as NSError where error.domain == "RhythmFamilyAdmission" { return ["admission": admissionIssue ?? "checking"] }
      let gen = generation
      let zone = CKRecordZone(zoneName: "rhythm-family-" + UUID().uuidString)
      _ = try await database("private").save(zone)
      guard gen == generation else { throw familyError("Account changed") }
      let root = CKRecord(recordType: "FamilyGroup", recordID: CKRecord.ID(recordName: "group", zoneID: zone.zoneID))
      root["name"] = name as CKRecordValue; root["creatorId"] = user as CKRecordValue
      root["createdAt"] = NSNumber(value: Int64(Date().timeIntervalSince1970 * 1000)); stampFamilyRecord(root)
      let share = CKShare(rootRecord: root); share.publicPermission = .none; share[CKShare.SystemFieldKey.title] = name as CKRecordValue
      let results = try await database("private").modifyRecords(saving: [root, share], deleting: [], savePolicy: .ifServerRecordUnchanged, atomically: true)
      let saved = try results.saveResults[root.recordID]!.get()
      _ = try results.saveResults[share.recordID]!.get()
      guard gen == generation else { throw familyError("Account changed") }
      let a = FamilyAddress(scope: "private", id: root.recordID), data = try archiveRecord(saved)
      try commit { $0.records[a.key] = data; $0.addresses[a.key] = a; $0.syncStates[a.key] = FamilySyncState(record: a, state: "synced") }
      try await verifyAccess(a)
      _ = try saveProfile(saved, scope: "private", name: display, color: color)
      return a.json
    case "acceptURL":
      guard let raw = args["url"] as? String, let url = URL(string: raw), url.scheme == "https", ["icloud.com", "www.icloud.com"].contains(url.host ?? ""), url.path.hasPrefix("/share/"), url.user == nil, url.password == nil, url.port == nil else { throw familyError("Invalid invitation URL") }
      let metadata = try await container.shareMetadata(for: url)
      guard requestGeneration == generation else { throw familyError("Account changed") }
      do { try await accept(metadata) }
      catch let error as NSError where error.domain == "RhythmFamilyAdmission" { return ["admission": admissionIssue ?? "checking"] }
      return true
    case "members":
      let result = try await members(FamilyAddress.parse(args["group"]))
      guard requestGeneration == generation else { throw familyError("Account changed") }
      return result
    case "setGroupName":
      let a = try FamilyAddress.parse(args["group"])
      _ = try ownerGroup(a)
      guard let name = args["name"] as? String, !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, name.count <= 100,
            archive.pending[a.key] == nil else { throw familyError("Invalid name or group update pending") }
      let fresh = try await database("private").record(for: a.id)
      guard requestGeneration == generation, fresh.recordType == "FamilyGroup", let shareID = fresh.share?.recordID,
            let share = try await database("private").record(for: shareID) as? CKShare else { throw familyError("Share changed") }
      guard requestGeneration == generation, share.publicPermission == .none,
            share.currentUserParticipant?.role == .owner, share.currentUserParticipant?.acceptanceStatus == .accepted else { throw familyError("Only owner may rename a group") }
      fresh["name"] = name.trimmingCharacters(in: .whitespacesAndNewlines) as CKRecordValue; stampFamilyRecord(fresh)
      share[CKShare.SystemFieldKey.title] = name.trimmingCharacters(in: .whitespacesAndNewlines) as CKRecordValue
      // Optimistic server tags protect concurrent participant/permission edits.
      // Never rebuild a CKShare or overwrite its participants to rename it.
      let changes = try await database("private").modifyRecords(saving: [fresh, share], deleting: [], savePolicy: .ifServerRecordUnchanged, atomically: true)
      guard let rootResult = changes.saveResults[fresh.recordID], let shareResult = changes.saveResults[share.recordID] else { throw familyError("Incomplete group rename response") }
      let saved = try rootResult.get(); _ = try shareResult.get()
      guard requestGeneration == generation else { throw familyError("Account changed") }
      let bytes = try archiveRecord(saved)
      try commit { $0.records[a.key] = bytes; $0.addresses[a.key] = a; $0.syncStates[a.key] = FamilySyncState(record: a, state: "synced") }
      return a.json
    case "setProfile":
      let a = try FamilyAddress.parse(args["group"]), r = try group(a, writing: true)
      guard let name = args["displayName"] as? String, !name.isEmpty, let color = args["color"] as? String else { throw familyError("Invalid profile") }
      return try saveProfile(r, scope: a.scope, name: name, color: color).json
    case "setMemberProfile":
      let a = try FamilyAddress.parse(args["group"]), r = try ownerGroup(a)
      guard let identity = args["userId"] as? String, let name = args["displayName"] as? String, !name.isEmpty,
            let color = args["color"] as? String else { throw familyError("Only owner may assign member profiles") }
      let participants = try await members(a)
      guard requestGeneration == generation else { throw familyError("Account changed") }
      guard participants.contains(where: { $0["id"] as? String == identity && $0["status"] as? String == "accepted" }) else { throw familyError("Not an accepted share participant") }
      return try saveProfile(r, scope: a.scope, name: name, color: color, memberIdentity: identity).json
    case "commitItem":
      let a = try FamilyAddress.parse(args["group"]), root = try group(a, writing: true)
      guard args["userId"] as? String == user,
            let kind = args["kind"] as? String, ["saveEvent", "saveTodo", "removeRecord"].contains(kind) else { throw familyError("Invalid item commit") }
      // No await from the version check through durable commit and receipt.
      // A concurrent engine callback cannot replace the checked record here.
      var original: CKRecord?
      if let expected = args["original"] as? [String: Any] {
        guard let name = expected["recordName"] as? String, !name.isEmpty,
              let type = expected["type"] as? String, ["SharedEvent", "SharedTodo"].contains(type),
              let mutation = expected["mutationId"] as? String, !mutation.isEmpty else { throw familyError("Invalid expected record") }
        let address = FamilyAddress(scope: a.scope, id: CKRecord.ID(recordName: name, zoneID: a.id.zoneID))
        let current = try cached(address)
        guard current.recordType == type, current.parent?.recordID == root.recordID,
              (current["isDeleted"] as? NSNumber)?.intValue != 1, current["mutationId"] as? String == mutation else { throw familyError("Record changed; review before retrying") }
        original = current
      }
      let committed: FamilyAddress
      if kind == "removeRecord" {
        guard let original else { throw familyError("Missing original record") }
        original["isDeleted"] = NSNumber(value: 1); stampFamilyRecord(original)
        try put(original, scope: a.scope, trace: trace)
        committed = FamilyAddress(scope: a.scope, id: original.recordID)
      } else {
        guard let input = args["input"] as? [String: Any],
              (input["id"] as? String) == original?.recordID.recordName,
              original == nil || original?.recordType == (kind == "saveEvent" ? "SharedEvent" : "SharedTodo") else { throw familyError("Record identity changed") }
        committed = try saveItem(kind, args: args, trace: trace)
      }
      let snapshotStart = ProcessInfo.processInfo.systemUptime
      let local = try snapshot()
      sharingTiming(trace, "local_snapshot", snapshotStart)
      return ["record": committed.json, "snapshot": local]
    case "saveEvent", "saveTodo": return try saveItem(operation, args: args, trace: trace).json
    case "removeRecord":
      let a = try FamilyAddress.parse(args["record"]), r = try cached(a)
      guard ["SharedTodo", "SharedEvent"].contains(r.recordType), let parent = r.parent else { throw familyError("Not a shared item") }
      let root = FamilyAddress(scope: a.scope, id: parent.recordID)
      try await verifyAccess(root)
      guard requestGeneration == generation else { throw familyError("Account changed") }
      _ = try group(root, writing: true)
      r["isDeleted"] = NSNumber(value: 1); stampFamilyRecord(r); try put(r, scope: a.scope); return true
    case "leaveGroup", "stopGroup":
      let a = try FamilyAddress.parse(args["group"]), root = try group(a)
      let abandoned = archive.pending.values.filter { $0.address.sameZone(a) && $0.kind == "save" }
      if operation == "stopGroup" {
        _ = try ownerGroup(a)
        try commit { next in
          next.zoneDeletes[a.key] = a
          next.access[a.key]?.status = "stopped"
          next.syncStates[a.key] = FamilySyncState(record: a, state: "pending")
          for p in abandoned { next.pending[p.address.key] = nil }
        }
        engines[a.scope]?.state.add(pendingDatabaseChanges: [.deleteZone(a.id.zoneID)])
      } else {
        guard a.scope == "shared", let id = root.share?.recordID else { throw familyError("Only participant can leave") }
        let address = FamilyAddress(scope: a.scope, id: id)
        let p = FamilyPending(address: address, kind: "leave", mutationId: UUID().uuidString)
        try commit { next in
          for item in abandoned { next.pending[item.address.key] = nil }
          next.pending[address.key] = p
          next.access[a.key]?.status = "left"
          next.syncStates[address.key] = FamilySyncState(record: address, state: "pending")
        }; enqueue(p)
      }
      engines[a.scope]?.state.remove(pendingRecordZoneChanges: abandoned.map { .saveRecord($0.address.id) })
      return true
    default: throw familyError("Unknown family operation")
    }
  }
  private func saveItem(_ operation: String, args: [String: Any], trace: String? = nil) throws -> FamilyAddress {
    let a = try FamilyAddress.parse(args["group"]), root = try group(a, writing: true)
    guard let input = args["input"] as? [String: Any], let title = input["title"] as? String, !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, title.count <= 500, let user else { throw familyError("Invalid item") }
    let type = operation == "saveEvent" ? "SharedEvent" : "SharedTodo"
    try ensureProfile(root, scope: a.scope)
    let name = input["id"] as? String ?? UUID().uuidString
    let id = CKRecord.ID(recordName: name, zoneID: a.id.zoneID), address = FamilyAddress(scope: a.scope, id: id)
    let record: CKRecord
    if input["id"] != nil {
      record = try cached(address)
      guard record.recordType == type, record.parent?.recordID == root.recordID, (record["isDeleted"] as? NSNumber)?.intValue != 1 else { throw familyError("Item no longer editable") }
    } else {
      record = CKRecord(recordType: type, recordID: id)
      record["creatorId"] = user as CKRecordValue
      record["creatorMember"] = CKRecord.Reference(recordID: memberID(user, in: a.id.zoneID), action: .none)
      record.parent = CKRecord.Reference(recordID: root.recordID, action: .none)
    }
    record["title"] = title.trimmingCharacters(in: .whitespacesAndNewlines) as CKRecordValue
    if type == "SharedEvent" {
      guard let allDay = input["allDay"] as? Bool else { throw familyError("Invalid event kind") }
      if allDay {
        guard let start = input["startDate"] as? String, let end = input["endDateExclusive"] as? String, validCalendarDate(start), validCalendarDate(end), end > start else { throw familyError("Invalid all-day dates") }
        record["startDate"] = start as CKRecordValue; record["endDateExclusive"] = end as CKRecordValue
        record["startAt"] = nil; record["endAt"] = nil; record["timeZoneID"] = nil
      } else {
        guard let start = input["startAt"] as? NSNumber, let end = input["endAt"] as? NSNumber, start.doubleValue.isFinite, end.doubleValue.isFinite, start.doubleValue >= 0, end.doubleValue >= start.doubleValue, end.doubleValue <= 8_640_000_000_000_000,
              let zone = input["timeZoneID"] as? String, !zone.hasPrefix("+"), !zone.hasPrefix("-"), TimeZone(identifier: zone) != nil else { throw familyError("Invalid event instants/timezone") }
        record["startAt"] = start; record["endAt"] = end; record["timeZoneID"] = zone as CKRecordValue
        record["startDate"] = nil; record["endDateExclusive"] = nil
      }
      let location = input["location"] as? String ?? "", note = input["note"] as? String ?? ""
      guard location.count <= 1000, note.count <= 10000 else { throw familyError("Event text too long") }
      record["allDay"] = NSNumber(value: allDay ? 1 : 0)
      record["location"] = location as CKRecordValue; record["note"] = note as CKRecordValue
    } else {
      guard let done = input["done"] as? Bool else { throw familyError("Invalid todo status") }
      if let due = input["dueAt"] as? NSNumber { guard due.doubleValue.isFinite, due.doubleValue >= 0, due.doubleValue <= 8_640_000_000_000_000 else { throw familyError("Invalid due date") }; record["dueAt"] = due }
      else { record["dueAt"] = nil }
      let wasDone = (record["done"] as? NSNumber)?.boolValue ?? false
      record["done"] = NSNumber(value: done ? 1 : 0)
      if !done { record["completedBy"] = nil }
      else if !wasDone { record["completedBy"] = user as CKRecordValue }
    }
    stampFamilyRecord(record); try put(record, scope: a.scope, trace: trace); return address
  }
  private func snapshot() throws -> [String: Any] {
    let hidden = Array(archive.zoneDeletes.values) + archive.pending.values.filter { $0.kind == "leave" }.map(\.address)
    var records: [[String: Any]] = []
    for (key, data) in archive.records {
      guard let a = archive.addresses[key], !hidden.contains(where: { $0.sameZone(a) }) else { continue }
      let root = FamilyAddress(scope: a.scope, id: CKRecord.ID(recordName: "group", zoneID: a.id.zoneID))
      guard (try? group(root)) != nil else { continue }
      let r = try unarchiveRecord(data)
      guard ["FamilyGroup", "SharedEvent", "SharedTodo", "FamilyMember"].contains(r.recordType), (r["isDeleted"] as? NSNumber)?.intValue != 1 else { continue }
      var fields: [String: Any] = [:]
      for k in r.allKeys() {
        if let v = r[k] as? String { fields[k] = v }
        else if let v = r[k] as? NSNumber { fields[k] = v }
      }
      if let creator = r["creatorMember"] as? CKRecord.Reference, creator.recordID.zoneID == a.id.zoneID {
        fields["creatorMemberId"] = creator.recordID.recordName
      }
      var row = a.json; row["type"] = r.recordType; row["fields"] = fields; records.append(row)
    }
    let syncStates: [[String: Any]] = archive.syncStates.values.map { state in
      var row: [String: Any] = ["record": state.record.json, "state": state.state]
      if let code = state.errorCode { row["errorCode"] = code }; return row
    }
    let access: [[String: Any]] = archive.access.values.map {
      return ["group": $0.group.json, "role": $0.role, "permission": $0.permission, "status": $0.status, "checkedAt": $0.checkedAt,
              "verified": $0.status == "accepted" && $0.permission != "none"]
    }
    return ["userId": user ?? "", "records": records, "pendingCount": archive.pending.count + archive.zoneDeletes.count, "syncStates": syncStates, "access": access, "admissionIssue": admissionIssue as Any? ?? NSNull(), "admissionPending": !archive.zoneDeletes.isEmpty || archive.pending.values.contains(where: { $0.kind == "leave" })]
  }
  func sync() async throws {
    syncRevision += 1
    if let syncTask { return try await syncTask.value }
    let id = UUID()
    let job = Task { try await self.drainSync() }
    syncTask = job; syncTaskID = id
    defer { if syncTaskID == id { syncTask = nil; syncTaskID = nil } }
    try await job.value
  }
  private func drainSync() async throws {
    var observed: Int
    repeat {
      observed = syncRevision
      try await runSync()
    } while observed != syncRevision
  }
  private func runSync() async throws {
    let gen = generation
    for p in archive.pending.values { enqueue(p) }
    for engine in Array(engines.values) {
      try Task.checkCancellation()
      try await engine.fetchChanges()
      guard gen == generation, healthy else { throw familyError("Family sync interrupted") }
      await refreshAccess()
      guard scope(of: engine) != nil else { continue }
      try await engine.sendChanges()
    }
    await refreshAccess()
  }
  func accept(_ metadata: CKShare.Metadata) async throws {
    guard metadata.containerIdentifier == Self.containerID else { throw familyError("Different CloudKit container") }
    guard metadata.share.publicPermission == .none, metadata.participantRole == .privateUser,
          let rootID = metadata.hierarchicalRootRecordID, rootID.recordName == "group",
          rootID.zoneID.zoneName.hasPrefix("rhythm-family-") else { throw familyError("Only an invited private group participant may join") }
    guard metadata.participantStatus == .pending || metadata.participantStatus == .accepted else { throw familyError("Invitation is no longer usable") }
    try await prepare()
    let gen = generation
    let reservation: UUID?
    if metadata.participantStatus != .accepted { reservation = try reserveAdmission() } else { reservation = nil }
    defer { if let reservation { releaseAdmission(reservation) } }
    if metadata.participantStatus != .accepted {
      // Invitations never require a Premium entitlement, only the common cap.
      let alreadyJoined = try await checkAdmission(existingGroup: FamilyAddress(scope: "shared", id: rootID))
      if !alreadyJoined { _ = try await container.accept(metadata) }
    }
    guard gen == generation else { throw familyError("Account changed") }
    let zone = metadata.share.recordID.zoneID
    try commit { next in next.access = next.access.filter { !($0.value.group.scope == "shared" && $0.value.group.id.zoneID == zone) } }
    try await resetEngine("shared")
    guard gen == generation else { throw familyError("Account changed") }
    try await sync()
    for a in archive.addresses.values where a.scope == "shared" && a.recordName == "group" {
      if let root = try? group(a, writing: true) { try ensureProfile(root, scope: a.scope) }
    }
    admissionIssue = nil
    // A member's profile is explicit input via setProfile, never a fabricated name.
  }
  func invitation(_ address: FamilyAddress, managing: Bool = false) async throws -> (CKShare, CKContainer, String) {
    try await prepare(); try await verifyAccess(address); _ = try group(address)
    if managing { _ = try ownerGroup(address) }
    let gen = generation
    let fresh = try await database(address.scope).record(for: address.id)
    guard gen == generation else { throw familyError("Account changed") }
    // Never recreate a revoked/stopped share merely to display participants/UI.
    guard let shareID = fresh.share?.recordID,
          let share = try await database(address.scope).record(for: shareID) as? CKShare else { throw familyError("Share no longer available") }
    guard gen == generation else { throw familyError("Account changed") }
    guard share.publicPermission == .none, let participant = share.currentUserParticipant,
          participant.acceptanceStatus == .accepted,
          participant.role == (address.scope == "private" ? .owner : .privateUser),
          !managing || participant.role == .owner else { throw familyError("Private share ownership could not be verified") }
    return (share, container, fresh["name"] as? String ?? "")
  }
  private func members(_ address: FamilyAddress) async throws -> [[String: Any]] {
    let (share, _, _) = try await invitation(address)
    let profiles = try archive.records.compactMap { entry -> CKRecord? in
      guard let source = archive.addresses[entry.key], source.sameZone(address) else { return nil }
      let record = try unarchiveRecord(entry.value)
      return record.recordType == "FamilyMember" && (record["isDeleted"] as? NSNumber)?.intValue != 1 ? record : nil
    }
    return share.participants.map { p in
      let id = p.userIdentity.userRecordID?.recordName
      let profile = id.flatMap { identity in profiles.first { $0["userId"] as? String == identity } }
      let status: String
      switch p.acceptanceStatus { case .accepted: status = "accepted"; case .pending: status = "pending"; case .removed: status = "removed"; default: status = "unknown" }
      return ["id": id as Any? ?? NSNull(), "role": p.role == .owner ? "owner" : p.role == .privateUser ? "participant" : "unknown", "status": status,
              "permission": p.permission == .readWrite ? "readWrite" : p.permission == .readOnly ? "readOnly" : "none",
              "displayName": profile?["displayName"] as? String as Any? ?? NSNull(), "color": profile?["color"] as? String as Any? ?? NSNull()]
    }
  }
  private func log(_ error: Error) { NSLog("[RhythmFamily] Operation failed (%@); personal state untouched.", String((error as NSError).code)) }
  func systemSharingStopped(_ address: FamilyAddress) async {
    do {
      try await prepare()
      if address.scope == "private" {
        // The system has already deleted CKShare. Do not require that deleted
        // share to be fetched again, or trust editable creatorId fields.
        guard archive.access[address.key]?.role == "owner" else { throw familyError("Owner was not verified") }
        let gen = generation
        let root = try await database("private").record(for: address.id)
        guard gen == generation, root.recordType == "FamilyGroup" else { throw familyError("Owner changed") }
        let abandoned = archive.pending.values.filter { $0.address.sameZone(address) && $0.kind == "save" }
        try commit { next in
          next.zoneDeletes[address.key] = address
          next.access[address.key]?.status = "stopped"
          next.syncStates[address.key] = FamilySyncState(record: address, state: "pending")
          for p in abandoned { next.pending[p.address.key] = nil }
        }
        engines["private"]?.state.remove(pendingRecordZoneChanges: abandoned.map { .saveRecord($0.address.id) })
        engines["private"]?.state.add(pendingDatabaseChanges: [.deleteZone(address.id.zoneID)])
        try await sync()
      } else {
        try commit { $0.access[address.key]?.status = "left" }
        try purge(address.id.zoneID, scope: "shared")
      }
    } catch { log(error) }
  }
  private func resetEngine(_ scope: String) async throws {
    let old = engines[scope]
    try commit(notify: false) { $0.checkpoints[scope] = nil }
    engines[scope] = CKSyncEngine(engineConfiguration(scope, checkpoint: nil))
    for p in archive.pending.values where p.address.scope == scope { enqueue(p) }
    if let old { Task { await old.cancelOperations() } }
  }
  private func markFailed(_ address: FamilyAddress, code: Int) throws {
    try commit { $0.syncStates[address.key] = FamilySyncState(record: address, state: "failed", errorCode: code) }
  }

  private func recoverPermissionFailure(_ address: FamilyAddress) async throws {
    let gen = generation
    var readOnly: FamilyAccess?
    if address.scope == "shared" {
      // A downgrade is not a revocation: query the actual CKShare before
      // discarding unauthorized optimistic changes and refetching server data.
      do {
        let root = try await database("shared").record(for: address.id)
        if let shareID = root.share?.recordID,
           let share = try await database("shared").record(for: shareID) as? CKShare,
           share.publicPermission == .none, let participant = share.currentUserParticipant, participant.role == .privateUser,
           participant.acceptanceStatus == .accepted, participant.permission == .readOnly {
          readOnly = FamilyAccess(group: address, role: "participant", permission: "readOnly", status: "accepted", checkedAt: Date().timeIntervalSince1970 * 1000)
        }
      } catch { log(error) }
    }
    guard gen == generation else { return }
    try purge(address.id.zoneID, scope: address.scope)
    if let readOnly { try commit { $0.access[address.key] = readOnly } }
  }

#if DEBUG
  private func probeUninvitedAcceptance(_ raw: String, confirmation: String) async throws -> [String: Any] {
    guard confirmation.hasPrefix("QA_SECURITY_"), let url = URL(string: raw), url.scheme == "https",
          ["icloud.com", "www.icloud.com"].contains(url.host ?? ""), url.path.hasPrefix("/share/"),
          url.user == nil, url.password == nil, url.port == nil else { throw familyError("Invalid disposable QA invitation") }
    let gen = generation
    let metadata: CKShare.Metadata
    do { metadata = try await container.shareMetadata(for: url) }
    catch {
      guard gen == generation else { throw familyError("Account changed") }
      let code = (error as? CKError)?.code
      return ["serverRejected": code == .permissionFailure, "cloudKitErrorCode": code?.rawValue ?? -1, "unexpectedWrite": false, "stage": "metadata"]
    }
    guard gen == generation, metadata.containerIdentifier == Self.containerID, metadata.share.publicPermission == .none,
          metadata.share[CKShare.SystemFieldKey.title] as? String == confirmation,
          metadata.participantRole != .owner,
          metadata.participantStatus != .pending, metadata.participantStatus != .accepted else { throw familyError("Use an uninvited account and a confirmed disposable share") }
    do {
      // Intentionally bypass the production invitation guard, only for this QA.
      _ = try await container.accept(metadata)
      guard gen == generation else { throw familyError("Account changed") }
      return ["serverRejected": false, "unexpectedWrite": true, "requiresOwnerRecovery": true]
    } catch {
      guard gen == generation else { throw familyError("Account changed") }
      let code = (error as? CKError)?.code
      return ["serverRejected": code == .permissionFailure, "cloudKitErrorCode": code?.rawValue ?? -1, "unexpectedWrite": false, "stage": "accept"]
    }
  }

  // Explicit destructive QA only: use a NEW, disposable QA_SECURITY_ group.
  // It never reads personal state or inserts anything into cache/outbox.
  private func probeShareAuthority(_ address: FamilyAddress, kind: String, confirmation: String) async throws -> [String: Any] {
    guard address.scope == "shared", ["elevateSelf", "changeOwnerPermission", "stopGroup"].contains(kind) else { throw familyError("Invalid participant QA probe") }
    try await verifyAccess(address)
    let root = try group(address)
    guard let name = root["name"] as? String, name.hasPrefix("QA_SECURITY_"), confirmation == name else { throw familyError("A disposable QA_SECURITY_ group and exact confirmation are required") }
    let gen = generation
    let fresh = try await database("shared").record(for: address.id)
    guard let shareID = fresh.share?.recordID, let share = try await database("shared").record(for: shareID) as? CKShare,
          gen == generation, share.publicPermission == .none,
          let participant = share.currentUserParticipant, participant.role == .privateUser,
          participant.acceptanceStatus == .accepted else { throw familyError("Not a verified private participant") }
    if kind == "elevateSelf", participant.permission != .readOnly { throw familyError("Elevation probe requires readOnly") }
    do {
      if kind == "stopGroup" {
        let result = try await database("shared").modifyRecords(saving: [], deleting: [address.id], atomically: true)
        guard let deleted = result.deleteResults[address.id] else { throw familyError("Missing probe result") }
        try deleted.get()
      } else {
        // Mutate the fetched CKShare ONLY in DEBUG, bypassing app authorization.
        if kind == "elevateSelf" { participant.permission = .readWrite }
        else { share.owner.permission = .readOnly }
        let result = try await database("shared").modifyRecords(saving: [share], deleting: [], savePolicy: .ifServerRecordUnchanged, atomically: true)
        guard let saved = result.saveResults[share.recordID] else { throw familyError("Missing probe result") }
        _ = try saved.get()
      }
      guard gen == generation else { throw familyError("Account changed") }
      // Never report success. Owner must recover/discard this disposable fixture.
      return ["serverRejected": false, "unexpectedWrite": true, "requiresOwnerRecovery": true]
    } catch {
      guard gen == generation else { throw familyError("Account changed") }
      let batch = error as? CKError
      let itemID = kind == "stopGroup" ? address.id : share.recordID
      let specific = (batch?.partialErrorsByItemID?[itemID] as? CKError) ?? batch
      return ["serverRejected": specific?.code == .permissionFailure, "cloudKitErrorCode": specific?.code.rawValue ?? -1, "unexpectedWrite": false]
    }
  }

#endif
#if DEBUG
  private func probeReadOnlyWrite(_ address: FamilyAddress) async throws -> [String: Any] {
    guard address.scope == "shared", let user else { throw familyError("QA probe requires participant") }
    try await verifyAccess(address)
    guard archive.access[address.key]?.permission == "readOnly" else { throw familyError("QA probe requires server-verified readOnly access") }
    let gen = generation
    let probe = CKRecord(recordType: "SharedTodo", recordID: CKRecord.ID(recordName: "qa-permission-" + UUID().uuidString, zoneID: address.id.zoneID))
    probe.parent = CKRecord.Reference(recordID: address.id, action: .none)
    probe["title"] = "QA_PERMISSION_PROBE" as CKRecordValue
    probe["creatorId"] = user as CKRecordValue; probe["done"] = NSNumber(value: 0)
    stampFamilyRecord(probe)
    // Intentionally bypass local write guards ONLY in DEBUG to test CloudKit's
    // real authority. Never inserts the probe into the local cache/outbox.
    let outcome: Result<CKRecord, Error>
    do {
      let result = try await database("shared").modifyRecords(saving: [probe], deleting: [], savePolicy: .ifServerRecordUnchanged, atomically: true)
      guard let saved = result.saveResults[probe.recordID] else { throw familyError("Missing CloudKit probe result") }
      outcome = saved
    } catch { outcome = .failure(error) }
    guard gen == generation else { throw familyError("Account changed") }
    switch outcome {
    case .success:
      // Unexpected server acceptance is a FAILED test. Remove only this probe.
      var removed = false
      do {
        let cleanup = try await database("shared").modifyRecords(saving: [], deleting: [probe.recordID], atomically: true)
        if let result = cleanup.deleteResults[probe.recordID] { try result.get(); removed = true }
      } catch { log(error) }
      return ["serverRejected": false, "unexpectedWrite": true, "cleanupSucceeded": removed]
    case .failure(let error):
      let batchError = error as? CKError
      let specific = (batchError?.partialErrorsByItemID?[probe.recordID] as? CKError) ?? batchError
      return ["serverRejected": specific?.code == .permissionFailure, "cloudKitErrorCode": specific?.code.rawValue ?? -1, "unexpectedWrite": false]
    }
  }
#endif
}

// MARK: - CKSyncEngine: both owner's private DB and participant's shared DB.
extension FamilyStore {
  private func scope(of engine: CKSyncEngine) -> String? { engines.first { $0.value === engine }?.key }
  public func nextRecordZoneChangeBatch(_ context: CKSyncEngine.SendChangesContext, syncEngine: CKSyncEngine) async -> CKSyncEngine.RecordZoneChangeBatch? {
    guard healthy, let scope = scope(of: syncEngine) else { return nil }
    let stale = syncEngine.state.pendingRecordZoneChanges.filter { change in
      switch change {
      case .saveRecord(let id), .deleteRecord(let id): return archive.pending[FamilyAddress(scope: scope, id: id).key] == nil
      @unknown default: return false
      }
    }
    syncEngine.state.remove(pendingRecordZoneChanges: stale)
    var changes = syncEngine.state.pendingRecordZoneChanges.filter { change in
      guard context.options.scope.contains(change) else { return false }
      if case .saveRecord(let id) = change {
        let root = FamilyAddress(scope: scope, id: CKRecord.ID(recordName: "group", zoneID: id.zoneID))
        return (try? group(root, writing: true)) != nil
      }
      return true
    }
    // Bounded, one-zone batches. New member references are saved in the same
    // atomic batch before items that reference them. Keep other zones pending.
    let pendingSnapshot = archive.pending
    func address(_ change: CKSyncEngine.PendingRecordZoneChange) -> CKRecord.ID? {
      switch change { case .saveRecord(let id), .deleteRecord(let id): return id; @unknown default: return nil }
    }
    func rank(_ change: CKSyncEngine.PendingRecordZoneChange) -> Int {
      guard let id = address(change), let p = pendingSnapshot[FamilyAddress(scope: scope, id: id).key] else { return 2 }
      if p.kind == "leave" { return 0 }
      if let data = p.record, let r = try? unarchiveRecord(data), r.recordType == "FamilyMember" { return 1 }
      return 2
    }
    changes.sort { lhs, rhs in
      let a = rank(lhs), b = rank(rhs)
      if a != b { return a < b }
      return (address(lhs)?.recordName ?? "") < (address(rhs)?.recordName ?? "")
    }
    if let zone = changes.first.flatMap(address)?.zoneID { changes = Array(changes.filter { address($0)?.zoneID == zone }.prefix(100)) }
    var records: [CKRecord.ID: CKRecord] = [:]
    for p in archive.pending.values where p.address.scope == scope && p.kind == "save" {
      if let data = p.record, let record = try? unarchiveRecord(data) { records[record.recordID] = record }
    }
    let frozenRecords = records
    var batch = await CKSyncEngine.RecordZoneChangeBatch(pendingChanges: changes) { id in frozenRecords[id] }
    batch?.atomicByZone = true
    return batch
  }
  public func handleEvent(_ event: CKSyncEngine.Event, syncEngine: CKSyncEngine) async {
    guard healthy, let scope = scope(of: syncEngine) else { return }
#if DEBUG
    if performanceEnabled {
      // Aggregate engine/network intervals, deliberately NOT attributed to the
      // last item trace: batches may contain multiple groups and operations.
      switch event {
      case .willFetchChanges: syncTimingStarts[scope + "-fetch"] = ProcessInfo.processInfo.systemUptime
      case .willSendChanges: syncTimingStarts[scope + "-send"] = ProcessInfo.processInfo.systemUptime
      case .didFetchChanges:
        if let start = syncTimingStarts.removeValue(forKey: scope + "-fetch") { sharingTiming("engine-" + scope, "cloud_fetch", start) }
      case .didSendChanges:
        if let start = syncTimingStarts.removeValue(forKey: scope + "-send") { sharingTiming("engine-" + scope, "cloud_send", start) }
      default: break
      }
    }
#endif
    var needsReset = false
    var permissionFailures = Set<FamilyAddress>()
    do {
      switch event {
      case .stateUpdate(let e): try commit { $0.checkpoints[scope] = e.stateSerialization }
      case .accountChange(let e):
        switch e.changeType {
        case .signOut, .switchAccounts: await invalidate()
        case .signIn: break // prepare() already bound this engine to the authenticated account.
        @unknown default: await invalidate()
        }
      case .fetchedDatabaseChanges(let e):
        for d in e.deletions { try purge(d.zoneID, scope: scope) }
      case .fetchedRecordZoneChanges(let e):
        for m in e.modifications { try receive(m.record, scope: scope) }
        for d in e.deletions {
          if scope == "shared", d.recordType == "cloudkit.share" { try purge(d.recordID.zoneID, scope: scope) }
          else { try hardDelete(d.recordID, scope: scope) }
        }
      case .sentRecordZoneChanges(let e):
        for r in e.savedRecords { try acknowledged(r, scope: scope) }
        for id in e.deletedRecordIDs { try hardDelete(id, scope: scope) }
        for failure in e.failedRecordSaves {
          let address = FamilyAddress(scope: scope, id: failure.record.recordID)
          try markFailed(address, code: failure.error.code.rawValue)
          if failure.error.code == .serverRecordChanged, let server = failure.error.serverRecord {
#if DEBUG
            qaConflicts += 1
#endif
            try receive(server, scope: scope)
            if let p = archive.pending[FamilyAddress(scope: scope, id: server.recordID).key] { enqueue(p) }
          } else if failure.error.code == .unknownItem || failure.error.code == .zoneNotFound || failure.error.code == .permissionFailure {
            // Never resurrect a removed record/share or recreate a revoked zone.
            if failure.error.code == .unknownItem { try hardDelete(failure.record.recordID, scope: scope) }
            else if failure.error.code == .permissionFailure {
              permissionFailures.insert(FamilyAddress(scope: scope, id: CKRecord.ID(recordName: "group", zoneID: failure.record.recordID.zoneID)))
            } else { try purge(failure.record.recordID.zoneID, scope: scope) }
          } else { log(failure.error) } // CKSyncEngine retries transient errors.
        }
        for (id, error) in e.failedRecordDeletes {
          try markFailed(FamilyAddress(scope: scope, id: id), code: error.code.rawValue)
          if error.code == .unknownItem { try hardDelete(id, scope: scope) }
          else if error.code == .permissionFailure { permissionFailures.insert(FamilyAddress(scope: scope, id: CKRecord.ID(recordName: "group", zoneID: id.zoneID))) }
          else if error.code == .zoneNotFound { try purge(id.zoneID, scope: scope) }
          else { log(error) }
        }
      case .sentDatabaseChanges(let e):
        for zone in e.deletedZoneIDs { try purge(zone, scope: scope) }
        for (zone, error) in e.failedZoneDeletes {
          try markFailed(FamilyAddress(scope: scope, id: CKRecord.ID(recordName: "group", zoneID: zone)), code: error.code.rawValue)
          if error.code == .zoneNotFound || error.code == .unknownItem { try purge(zone, scope: scope) }
          else { log(error) }
        }
      default: break
      }
      for address in permissionFailures {
#if DEBUG
        qaPermissionFailures += 1
#endif
        try await recoverPermissionFailure(address)
        needsReset = true
      }
      if needsReset, self.scope(of: syncEngine) != nil { try await resetEngine(scope) }
    } catch {
      // Do not checkpoint past unpersisted fetched data. Disk failure disables
      // this account's session; restart replays from the last durable archive.
      healthy = false; log(error)
    }
  }
  private func receive(_ remote: CKRecord, scope: String) throws {
    guard ["FamilyGroup", "SharedEvent", "SharedTodo", "FamilyMember"].contains(remote.recordType), remote.recordID.zoneID.zoneName.hasPrefix("rhythm-family-") else { return }
    let a = FamilyAddress(scope: scope, id: remote.recordID)
    let root = FamilyAddress(scope: scope, id: CKRecord.ID(recordName: "group", zoneID: a.id.zoneID))
    if ["left", "stopped", "revoked"].contains(archive.access[root.key]?.status ?? "") { return }
    if let local = archive.records[a.key].flatMap({ try? unarchiveRecord($0) }), (local["isDeleted"] as? NSNumber)?.intValue == 1, (remote["isDeleted"] as? NSNumber)?.intValue != 1 {
      try put(overlayFamilyRecord(local, on: remote), scope: scope); return
    }
    if let p = archive.pending[a.key], p.kind == "save", let bytes = p.record {
      let local = try unarchiveRecord(bytes)
      if newerFamilyRecord(local, than: remote) {
        let merged = try overlayFamilyRecord(local, on: remote)
        try put(merged, scope: scope); return
      }
    }
    let data = try archiveRecord(remote)
    try commit { $0.records[a.key] = data; $0.addresses[a.key] = a; $0.pending[a.key] = nil; $0.syncStates[a.key] = FamilySyncState(record: a, state: "synced") }
    engines[scope]?.state.remove(pendingRecordZoneChanges: [.saveRecord(a.id)])
  }
  private func acknowledged(_ server: CKRecord, scope: String) throws {
    let a = FamilyAddress(scope: scope, id: server.recordID)
    if let p = archive.pending[a.key], p.kind == "save", let data = p.record,
       p.mutationId != server["mutationId"] as? String {
      // A newer local edit happened while a batch was in flight; retain it.
      try put(overlayFamilyRecord(unarchiveRecord(data), on: server), scope: scope)
    } else { try receive(server, scope: scope) }
  }
  private func hardDelete(_ id: CKRecord.ID, scope: String) throws {
    let a = FamilyAddress(scope: scope, id: id)
    if archive.pending[a.key]?.kind == "leave" || id.recordName == "group" || archive.records[a.key].flatMap({ try? unarchiveRecord($0) }) is CKShare {
      try purge(id.zoneID, scope: scope); return
    }
    try commit { $0.records[a.key] = nil; $0.addresses[a.key] = nil; $0.pending[a.key] = nil }
    engines[scope]?.state.remove(pendingRecordZoneChanges: [.saveRecord(id), .deleteRecord(id)])
  }
}
