// Skills that the API has but doesn't link to the skill that opens them, by profession.
// Without this list the download would leave them out. `src/mechanics.ts` says where each one goes.

export const UNLINKED: Record<string, number[]> = {
  Engineer: [
    44588, 42965, 44530, 45783, // Photon Forge (its fifth skill is linked)
    6118, 6092, 6089, 6090, 6077, 6091, 29515, 6164, // Tool belt skills: the API links their second step
  ],
  Guardian: [76982, 77339, 76708, 76924], // Radiant Forge (its fifth skill is linked)
  Ranger: [
    77183, 77319, 77012, 76807, // Cyclone Bow (the rest is linked)
    73030, 72913, 73150, 72993, // The land spear's stealth attacks
  ],
  Thief: [
    63155, 63362, 63167, 63220, 63160, // Specter: Shadow Shroud (its fifth skill is linked)
    39960, 40133, 40888, 40903, 40904, 42863, 43373, 43768, 44526, // Deadeye: stolen skills
    13005, 13114, 13125, 72034, // Stealth attacks (the rest are linked)
    50481, 50484, 50466, 50451, 69250, 69173, 71835, 50417, 50449, // Deadeye: their malicious versions (the rest are linked)
  ],
}
