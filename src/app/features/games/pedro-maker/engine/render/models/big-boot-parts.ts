import { box, type VoxelBox } from '../voxel-geometry';

export const BIG_BOOT_COLOR = '#40c057';
const BIG_BOOT_RIM = '#b2f2bb';
const BIG_BOOT_SOLE = '#1e5128';
const BIG_BOOT_SHINE = '#8ce99a';

/** O cano passa um pouquinho dos ombros: some o corpo, e a cabeça fica de fora. */
const RIM_ABOVE_SHOULDERS = 0.04;

/**
 * A bota grande da Bota: o herói vai dentro dela, com a cabeça de fora.
 *
 * Cresce até a altura dos ombros de cada herói (`shoulderY`), então serve
 * tanto no Pedro quanto nos heróis mais altos. O bico aponta para a frente
 * (+z), como o rosto.
 */
export function bigBootParts(shoulderY: number): readonly VoxelBox[] {
  const rimY = shoulderY + RIM_ABOVE_SHOULDERS;
  const shaftHeight = rimY - 0.06;

  return [
    // Sola grossa, comprida para a frente.
    box(0, 0.05, 0.1, 0.84, 0.1, 0.9, BIG_BOOT_SOLE),
    // Cano, do chão até a borda.
    box(0, 0.06 + shaftHeight / 2, -0.04, 0.76, shaftHeight, 0.62, BIG_BOOT_COLOR),
    // Bico arredondado na frente.
    box(0, 0.26, 0.36, 0.74, 0.32, 0.34, BIG_BOOT_COLOR),
    box(0, 0.44, 0.3, 0.6, 0.08, 0.26, BIG_BOOT_COLOR),
    // Brilho no bico e a borda clara em volta da boca da bota.
    box(-0.2, 0.36, 0.53, 0.14, 0.08, 0.01, BIG_BOOT_SHINE),
    box(0, rimY, -0.04, 0.84, 0.08, 0.7, BIG_BOOT_RIM),
  ];
}
