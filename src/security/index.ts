/**
 * Security module exports.
 */

export {
  generateShareToken,
  verifyShareToken,
  hashToken,
  buildShareUrl,
  extractTokenFromPath,
  type ShareTokenPayload,
  type ShareTokenVerificationResult,
  type ShareLinkData,
} from './share-token';

export {
  verifyShareTokenWithDb,
  markShareLinkUsed,
  disableShareLink,
  disableAllShareLinksForScenario,
  type DbVerificationResult,
} from './verify-share-token-db';
