import { Hospital } from '../types';

/**
 * Seeded Hospitals for Verification and Issuance
 * Public keys are bundled in the client so offline verification is 100% possible.
 * Private keys are stored here ONLY for synthetic demo signing in prototype mode.
 */
export const HOSPITALS: Hospital[] = [
  {
    id: 'HOSP-DIST-01',
    name: 'District General Hospital',
    shortName: 'District Hospital',
    type: 'district',
    location: 'Hospital Road, Central District, Kerala',
    contactNumber: '+91 484 2351200',
    publicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: 'f83OJ3D2xFmT5vUshQBqa25bznW15DF88266v8L3514',
      y: 'x_da7W7Lj83WszLw_YnK85uMh6B6P5d1b7V6t4h9123',
    },
    privateKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      d: 'W6Y8k-0437hW-3_2k8vD5Q9R01s_89L3hB8F7V6T512',
      x: 'f83OJ3D2xFmT5vUshQBqa25bznW15DF88266v8L3514',
      y: 'x_da7W7Lj83WszLw_YnK85uMh6B6P5d1b7V6t4h9123',
    },
  },
  {
    id: 'HOSP-TALUK-02',
    name: 'Taluk Headquarters Hospital',
    shortName: 'Taluk Hospital',
    type: 'taluk',
    location: 'Station Road, Taluk Junction, Kerala',
    contactNumber: '+91 484 2624500',
    publicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: 'W1e0V7s5N8y-4_h9M3B6Q7R1t_82L4hC9G8W7U6V534',
      y: 'Y2f1W8t6O9z-5_i0N4C7R8S2u_93M5iD0H9X8V7W645',
    },
    privateKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      d: 'Z3g2X9u7P0a-6_j1O5D8S9T3v_04N6jE1I0Y9W8X756',
      x: 'W1e0V7s5N8y-4_h9M3B6Q7R1t_82L4hC9G8W7U6V534',
      y: 'Y2f1W8t6O9z-5_i0N4C7R8S2u_93M5iD0H9X8V7W645',
    },
  },
  {
    id: 'LAB-APEX-03',
    name: 'Apex Diagnostic & Imaging Centre',
    shortName: 'Apex Diagnostics',
    type: 'private_lab',
    location: '42 Ring Road, Tech Corridor, Kerala',
    contactNumber: '+91 484 4118900',
    publicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: 'k_5b1V7s3N8y_9_h4M6B2Q5R8t_12L7hC3G9W1U4V812',
      y: 'l_6c2W8t4O9z_0_i5N7C3R6S9u_23M8iD4H0X2V5W923',
    },
    privateKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      d: 'm_7d3X9u5P0a_1_j6O8D4S7T0v_34N9jE5I1Y3W6X034',
      x: 'k_5b1V7s3N8y_9_h4M6B2Q5R8t_12L7hC3G9W1U4V812',
      y: 'l_6c2W8t4O9z_0_i5N7C3R6S9u_23M8iD4H0X2V5W923',
    },
  },
];

export const HOSPITAL_REGISTRY = new Map<string, Hospital>(
  HOSPITALS.map((h) => [h.id, h])
);
