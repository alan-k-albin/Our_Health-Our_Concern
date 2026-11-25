import { Hospital } from '../types';

/**
 * Seeded Hospitals for Verification and Issuance
 * Public keys are bundled in the client so offline verification is 100% possible.
 * Private keys are NEVER stored here; for demo signing they live in DEMO_ONLY_hospital_keys.ts.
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
      x: '_AhLe3BddGpLSOnvBKZTniDGSZ94Qi4ibv5VXvy9ygY',
      y: 'FQLvVlD6OQYjj20ZS1oNd83HTADtkTo8qbsFSrmOBEQ',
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
      x: 'KF59P11X7MQCJwtEjXKiHmSq6ugNjdLVzRxulYvzYXg',
      y: 'TcAraw65deYwO4_55LD83vl8XO2aeUeOXbhaENgINmA',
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
      x: '1sv_qlWxtnf1ky_DPCl5hO_suK83x8P2aD_3H63A93A',
      y: 'DnaMwP9XcSPy4DDxpG0oaDq1RtUuDoBn7uhUPOFhBP4',
    },
  },
];

export const HOSPITAL_REGISTRY = new Map<string, Hospital>(
  HOSPITALS.map((h) => [h.id, h])
);
