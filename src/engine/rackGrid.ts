/**
 * 10" rack geometry.
 *
 * There is no ratified standard for 10" racks — it's a community ecosystem and the
 * variants disagree, particularly on hole pitch. These are the common conventions and
 * serve as defaults only; prefer calibrating against a real imported rail (phase 4).
 * The one value that is genuinely universal is the rack unit itself.
 */

/** Rack unit height. Same as 19" racks. This one is solid. */
export const RACK_UNIT_MM = 44.45;

/** Nominal outer width — the "10 inch". */
export const RACK_OUTER_WIDTH_MM = 254;

/** Centre-to-centre distance between mounting holes. Convention, not standard. */
export const RACK_HOLE_PITCH_MM = 236.525;

/** Clear width between the posts. Follows from the pitch; verify per design. */
export const RACK_USABLE_WIDTH_MM = 222;

/**
 * How far off an exact multiple of RACK_UNIT_MM a measurement can be and still be
 * treated as a confident U match. Printed faceplates are deliberately undersized so
 * they don't bind in the frame, so this needs slack.
 */
export const UNIT_TOLERANCE_MM = 3;

export type Axis = 'x' | 'y' | 'z';

export interface UnitFit {
  /** Whole rack units, rounded. 0 when nothing plausible fits. */
  units: number;
  /** Which axis was interpreted as the rack-face height. */
  axis: Axis;
  /** How far that axis is from an exact multiple, in mm. */
  deviationMm: number;
  /** True when within UNIT_TOLERANCE_MM — i.e. safe to auto-tag. */
  confident: boolean;
}

/** Whole rack units for a height in mm, rounded to nearest. */
export function unitsForHeight(mm: number): number {
  return Math.round(mm / RACK_UNIT_MM);
}

/** Exact height in mm for a whole number of rack units. */
export function heightForUnits(units: number): number {
  return units * RACK_UNIT_MM;
}

/**
 * Work out how many rack units a part is, without knowing how it was exported.
 *
 * An STL can be oriented any way up, so every axis is tested and the best integer-U
 * fit wins. Y breaks ties because it's the app's up-axis and the common export
 * orientation. When nothing fits within tolerance the result is still returned, but
 * flagged unconfident so the UI can ask rather than assume.
 */
export function deriveUnits(size: { x: number; y: number; z: number }): UnitFit {
  const axes: Axis[] = ['y', 'x', 'z'];
  let best: UnitFit | null = null;

  for (const axis of axes) {
    const mm = size[axis];
    const units = unitsForHeight(mm);
    if (units < 1) continue;

    const deviationMm = Math.abs(mm - heightForUnits(units));
    if (!best || deviationMm < best.deviationMm) {
      best = { units, axis, deviationMm, confident: deviationMm <= UNIT_TOLERANCE_MM };
    }
  }

  return best ?? { units: 0, axis: 'y', deviationMm: 0, confident: false };
}