// Auto-generated registry of all 52 user character JSON specs (single source of truth).
// Zero simplified placeholders: every actor draws directly from its JSON spec via specDraw.ts.
import { Actor } from '../cast';
import spec_blind2_ines from './specs/blind2_ines.json';
import spec_blind2_theo from './specs/blind2_theo.json';
import spec_blind3_felix from './specs/blind3_felix.json';
import spec_blind3_nora from './specs/blind3_nora.json';
import spec_blind3_okafor from './specs/blind3_okafor.json';
import spec_blind4_rosa from './specs/blind4_rosa.json';
import spec_blind4_sam from './specs/blind4_sam.json';
import spec_blind5_lena from './specs/blind5_lena.json';
import spec_blind5_mo from './specs/blind5_mo.json';
import spec_blind6_bea from './specs/blind6_bea.json';
import spec_blind6_otto from './specs/blind6_otto.json';
import spec_blind_dot from './specs/blind_dot.json';
import spec_blind_gus from './specs/blind_gus.json';
import spec_boss from './specs/boss.json';
import spec_bouncer from './specs/bouncer.json';
import spec_br_guy from './specs/br_guy.json';
import spec_br_lena from './specs/br_lena.json';
import spec_br_maya from './specs/br_maya.json';
import spec_br_w1 from './specs/br_w1.json';
import spec_br_w2 from './specs/br_w2.json';
import spec_br_w3 from './specs/br_w3.json';
import spec_br_w4 from './specs/br_w4.json';
import spec_chef from './specs/chef.json';
import spec_docs4_rider from './specs/docs4_rider.json';
import spec_dotty from './specs/dotty.json';
import spec_engineer from './specs/engineer.json';
import spec_farmer from './specs/farmer.json';
import spec_greta from './specs/greta.json';
import spec_inspector from './specs/inspector.json';
import spec_mara from './specs/mara.json';
import spec_nurse from './specs/nurse.json';
import spec_passenger from './specs/passenger.json';
import spec_pip from './specs/pip.json';
import spec_postman from './specs/postman.json';
import spec_proof_june from './specs/proof_june.json';
import spec_proof_ray from './specs/proof_ray.json';
import spec_ruby from './specs/ruby.json';
import spec_s4_big from './specs/s4_big.json';
import spec_s4_chief from './specs/s4_chief.json';
import spec_s4_cook from './specs/s4_cook.json';
import spec_s4_diver1 from './specs/s4_diver1.json';
import spec_s4_diver2 from './specs/s4_diver2.json';
import spec_s4_kid from './specs/s4_kid.json';
import spec_s4_lt from './specs/s4_lt.json';
import spec_s4_navy from './specs/s4_navy.json';
import spec_s4_skipper from './specs/s4_skipper.json';
import spec_s4_smuggler from './specs/s4_smuggler.json';
import spec_s4_wire from './specs/s4_wire.json';
import spec_teen from './specs/teen.json';
import spec_townsperson from './specs/townsperson.json';
import spec_tycoon from './specs/tycoon.json';
import spec_walter from './specs/walter.json';

export const CHARACTER_SPECS: Record<string, Record<string, any>> = {
  'blind2_ines': spec_blind2_ines,
  'blind2_theo': spec_blind2_theo,
  'blind3_felix': spec_blind3_felix,
  'blind3_nora': spec_blind3_nora,
  'blind3_okafor': spec_blind3_okafor,
  'blind4_rosa': spec_blind4_rosa,
  'blind4_sam': spec_blind4_sam,
  'blind5_lena': spec_blind5_lena,
  'blind5_mo': spec_blind5_mo,
  'blind6_bea': spec_blind6_bea,
  'blind6_otto': spec_blind6_otto,
  'blind_dot': spec_blind_dot,
  'blind_gus': spec_blind_gus,
  'boss': spec_boss,
  'bouncer': spec_bouncer,
  'br_guy': spec_br_guy,
  'br_lena': spec_br_lena,
  'br_maya': spec_br_maya,
  'br_w1': spec_br_w1,
  'br_w2': spec_br_w2,
  'br_w3': spec_br_w3,
  'br_w4': spec_br_w4,
  'chef': spec_chef,
  'docs4_rider': spec_docs4_rider,
  'dotty': spec_dotty,
  'engineer': spec_engineer,
  'farmer': spec_farmer,
  'greta': spec_greta,
  'inspector': spec_inspector,
  'mara': spec_mara,
  'nurse': spec_nurse,
  'passenger': spec_passenger,
  'pip': spec_pip,
  'postman': spec_postman,
  'proof_june': spec_proof_june,
  'proof_ray': spec_proof_ray,
  'ruby': spec_ruby,
  's4_big': spec_s4_big,
  's4_chief': spec_s4_chief,
  's4_cook': spec_s4_cook,
  's4_diver1': spec_s4_diver1,
  's4_diver2': spec_s4_diver2,
  's4_kid': spec_s4_kid,
  's4_lt': spec_s4_lt,
  's4_navy': spec_s4_navy,
  's4_skipper': spec_s4_skipper,
  's4_smuggler': spec_s4_smuggler,
  's4_wire': spec_s4_wire,
  'teen': spec_teen,
  'townsperson': spec_townsperson,
  'tycoon': spec_tycoon,
  'walter': spec_walter,
};

export type CharacterId = keyof typeof CHARACTER_SPECS;

export const ALL_CHARACTER_IDS = Object.keys(CHARACTER_SPECS) as CharacterId[];

export function createSpecActor(id: string, height?: number): Actor {
  const spec = CHARACTER_SPECS[id];
  if (!spec) {
    throw new Error(`Unknown character spec "${id}". Available (${ALL_CHARACTER_IDS.length}): ${ALL_CHARACTER_IDS.slice(0, 8).join(', ')}...`);
  }
  const h = height ?? (spec.torso?.body?.H ? 1.56 * Number(spec.torso.body.H) : 1.52);
  return new Actor({
    body: '#333333',
    shirt: '#ffffff',
    hat: 'none',
    hatColor: '#333333',
    hair: '#333333',
    height: h,
    seed: id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 7),
    specJson: spec,
  });
}
