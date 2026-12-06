import * as THREE from "three";

// Shared coordinates so the field, the irrigation hardware and the rover mission
// all agree with each other (units are metres).
export const ROW_X = [-4.8, -1.6, 1.6, 4.8];
export const PLANT_Z = Array.from({ length: 17 }, (_, i) => -12 + i * 1.5);
export const BED_LENGTH = 26.4;
export const SOIL_Y = 0.058; // average soil surface height
export const BED_TOP_Y = SOIL_Y + 0.16; // crown of a raised crop bed

export const PIPE_Y = 0.72; // centre line of the main header and pump pipework
export const LATERAL_DX = 0.55; // drip lateral sits beside each crop row
export const LATERAL_Y = 0.21;
export const HEADER_X = -6.2;
export const HEADER_Z_START = 8.48; // pump discharge height / position
export const HEADER_Z_END = -15;
export const BRANCH_Z = -13.0; // where each branch drops to its drip lateral
export const VALVE_Z = -14.05; // solenoid valve sits on the raised branch
export const LATERAL_END_Z = 12.8;

export const PAD_TOP = 0.21; // utility pad (tank + pump) surface
export const TANK_POS = new THREE.Vector3(-8.15, PAD_TOP, 6.2);
export const PUMP_POS = new THREE.Vector3(-7.15, PAD_TOP, 8.5);
export const CONTROLLER_POS = new THREE.Vector3(-9.45, PAD_TOP, 8.1);
export const CONTROLLER_SIGNAL_POINT = new THREE.Vector3(-9.45, 1.05, 8.1);
export const PARKING_POS = new THREE.Vector3(8.9, 0, -7.0);
export const ROVER_Y = 0.072; // wheels rest on the soil / parking slab here

// Soil probes slide on the rover's linear actuators (rover-local Y of the probe centre).
export const PROBE_REST_Y = 0.178;
export const PROBE_DEPTH = 0.1; // lowering the probe puts its tip ~6 cm below the soil surface
