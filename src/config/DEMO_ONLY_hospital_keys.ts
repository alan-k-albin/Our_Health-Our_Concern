/**
 * DEMO ONLY: Shipped in client bundle for hackathon prototype demo signing only.
 * In a real production system, hospital signing keys are held strictly in server-side
 * Hardware Security Modules (HSMs) or secure enclaves.
 *
 * DO NOT USE OR IMPORT IN PRODUCTION CODE PATHS.
 */
export const DEMO_ONLY_HOSPITAL_PRIVATE_KEYS: Record<string, JsonWebKey> = {
  'HOSP-DIST-01': {
    kty: 'EC',
    crv: 'P-256',
    x: '_AhLe3BddGpLSOnvBKZTniDGSZ94Qi4ibv5VXvy9ygY',
    y: 'FQLvVlD6OQYjj20ZS1oNd83HTADtkTo8qbsFSrmOBEQ',
    d: '_pnCrj-1fkuzYh486fnTJVS6lwIct9OGqIbzy9pIWgs',
  },
  'HOSP-TALUK-02': {
    kty: 'EC',
    crv: 'P-256',
    x: 'KF59P11X7MQCJwtEjXKiHmSq6ugNjdLVzRxulYvzYXg',
    y: 'TcAraw65deYwO4_55LD83vl8XO2aeUeOXbhaENgINmA',
    d: 'J7iEVXt126CD9lSdV0fq0KcjyIKYC9ewZxBXNtsC9WM',
  },
  'LAB-APEX-03': {
    kty: 'EC',
    crv: 'P-256',
    x: '1sv_qlWxtnf1ky_DPCl5hO_suK83x8P2aD_3H63A93A',
    y: 'DnaMwP9XcSPy4DDxpG0oaDq1RtUuDoBn7uhUPOFhBP4',
    d: 'nEkYMMCJ15NS89FKK6liqimj0W6zD0mfiI0PTvoe3y8',
  },
};
