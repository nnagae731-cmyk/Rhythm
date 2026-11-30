/** Phase A/B photo-first revision. Approved 5-piece and infinite geometry remain byte-identical. */
export * from './geometryLegacy';
import {fixedTemplate as legacyFixedTemplate,type FIXED_IDS} from './geometryLegacy';
import {compactPhotoTemplate} from './photoGeometry';
export {legacyFixedTemplate};
export const TEMPLATE_VERSION=2;
export function fixedTemplate(id:typeof FIXED_IDS[number]){
  if(id==='heart-5'||id==='moon-5')return legacyFixedTemplate(id);
  return compactPhotoTemplate(id);
}
