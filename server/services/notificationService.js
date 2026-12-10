import Notification from '../models/Notification.js';

export const createNotification = async ({
  userId,
  type,
  title,
  message,
  relatedItemId = null,
  relatedClaimId = null,
  relatedHandoverId = null,
}) => {
  if (!userId) return null;

  return Notification.create({
    userId,
    type,
    title,
    message,
    relatedItemId,
    relatedClaimId,
    relatedHandoverId,
  });
};

export const notifyPotentialMatch = async ({
  recipientUserId,
  itemId,
  matchedItemName,
  score,
}) => {
  return createNotification({
    userId: recipientUserId,
    type: 'POTENTIAL_MATCH',
    title: 'Potential Match Identified',
    message: `A report matching "${matchedItemName}" was found (${score}% similarity suggestion). Review details and submit a claim if it belongs to you.`,
    relatedItemId: itemId,
  });
};

export const notifyClaimReceived = async ({ finderId, itemId, claimId, itemName }) => {
  return createNotification({
    userId: finderId,
    type: 'CLAIM_RECEIVED',
    title: 'New Ownership Claim Received',
    message: `Someone submitted an ownership claim for your found item "${itemName}". Please review their evidence carefully.`,
    relatedItemId: itemId,
    relatedClaimId: claimId,
  });
};

export const notifyFoundResponseReceived = async ({ ownerId, itemId, claimId, itemName }) => {
  return createNotification({
    userId: ownerId,
    type: 'CLAIM_RECEIVED',
    title: 'Someone Found Your Lost Item',
    message: `A community member marked "${itemName}" as found and shared handover details with you. Check Claims received to coordinate collection.`,
    relatedItemId: itemId,
    relatedClaimId: claimId,
  });
};

export const notifyClaimDecision = async ({
  claimantId,
  itemId,
  claimId,
  itemName,
  approved,
}) => {
  return createNotification({
    userId: claimantId,
    type: approved ? 'CLAIM_APPROVED' : 'CLAIM_REJECTED',
    title: approved ? 'Ownership Claim Approved' : 'Ownership Claim Rejected',
    message: approved
      ? `Your ownership claim for "${itemName}" has been approved by the finder.`
      : `Your ownership claim for "${itemName}" was not approved by the finder.`,
    relatedItemId: itemId,
    relatedClaimId: claimId,
  });
};

export const notifyContactShared = async ({ claimantId, itemId, claimId, itemName }) => {
  return createNotification({
    userId: claimantId,
    type: 'CONTACT_SHARED',
    title: 'Finder Shared Contact Details',
    message: `The finder shared contact information for "${itemName}" to coordinate a safe public handover.`,
    relatedItemId: itemId,
    relatedClaimId: claimId,
  });
};

export const notifyHandoverConfirmed = async ({
  recipientUserId,
  itemId,
  claimId,
  handoverId,
  itemName,
  completed,
}) => {
  return createNotification({
    userId: recipientUserId,
    type: 'HANDOVER_CONFIRMED',
    title: completed ? 'Item Recovery Completed' : 'Handover Confirmation Updated',
    message: completed
      ? `Both parties confirmed the handover of "${itemName}". The item is now marked as RECOVERED.`
      : `The other party confirmed handover for "${itemName}". Please confirm once you complete the handover.`,
    relatedItemId: itemId,
    relatedClaimId: claimId,
    relatedHandoverId: handoverId,
  });
};
