import Claim from '../models/Claim.js';
import Handover from '../models/Handover.js';
import Item from '../models/Item.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { serializePublicItem } from '../controllers/itemController.js';
import {
  notifyClaimDecision,
  notifyClaimReceived,
  notifyContactShared,
  notifyFoundResponseReceived,
} from './notificationService.js';

const serializeEvidenceFiles = (files = [], baseUrl) =>
  files.map((file) => ({
    _id: file._id,
    contentType: file.contentType,
    filename: file.filename || '',
    size: file.size,
    url: `${baseUrl}/${file._id}`,
  }));

/**
 * Attaches Handover records in batch to serialized claims (and auto-creates
 * missing Handover records for legacy approved / finder-initiated claims)
 * so the UI always renders handover confirmation controls directly.
 */
export const attachHandoversToClaims = async (claims = []) => {
  if (!claims.length) return [];

  for (const c of claims) {
    // Auto-upgrade any legacy Flow 2 PENDING claim created prior to auto-approval
    if (c.initiatedBy === 'FINDER' && c.verificationStatus === 'PENDING') {
      c.verificationStatus = 'APPROVED';
      c.decision = 'APPROVED';
      c.reviewedAt = c.reviewedAt || new Date();
      await c.save();
    }
  }

  const claimIds = claims.map((c) => c._id);
  const handovers = await Handover.find({ claimId: { $in: claimIds } });
  const handoverMap = new Map(handovers.map((h) => [h.claimId.toString(), h]));

  for (const c of claims) {
    if (c.verificationStatus === 'APPROVED' && !handoverMap.has(c._id.toString())) {
      const created = await Handover.create({
        itemId: c.foundItemId?._id || c.foundItemId,
        lostItemId: c.lostItemId?._id || c.lostItemId,
        claimId: c._id,
        finderId: c.finderId?._id || c.finderId,
        ownerId: c.claimantId?._id || c.claimantId,
        handoverLocation: c.contactSharing?.preferredHandoverLocation || '',
        notes: c.finderNote || c.reviewRemarks || '',
        status: 'INITIATED',
      });
      handoverMap.set(c._id.toString(), created);
    }
  }

  return claims.map((c) => ({
    claim: c,
    handover: handoverMap.get(c._id.toString()) || null,
  }));
};

/**
 * Serializes a Claim safely for the claimant or finder.
 * - Never exposes either item's privateDetails or privateImages.
 * - Never exposes raw Buffer data in JSON responses.
 * - Exposes finder contact/handover details after approval & consent, OR
 *   when the finder initiated a "I found this" response sharing their contact with the lost owner.
 */
export const serializeClaim = (claim, viewerUserId, handoverDoc = null) => {
  const viewerIdStr = viewerUserId.toString();
  const isFinder = claim.finderId?._id
    ? claim.finderId._id.toString() === viewerIdStr
    : claim.finderId.toString() === viewerIdStr;

  const isClaimant = claim.claimantId?._id
    ? claim.claimantId._id.toString() === viewerIdStr
    : claim.claimantId.toString() === viewerIdStr;

  const additionalImages = serializeEvidenceFiles(
    claim.submittedEvidence?.additionalImages || [],
    `/api/claims/${claim._id}/evidence/images`
  );

  const supportingDocuments = serializeEvidenceFiles(
    claim.submittedEvidence?.supportingDocuments || [],
    `/api/claims/${claim._id}/evidence/documents`
  );

  const isFinderInitiatedShared =
    claim.initiatedBy === 'FINDER' &&
    claim.contactSharing?.finderConsented === true &&
    (isClaimant || isFinder);

  const canAccessApprovedContact =
    claim.verificationStatus === 'APPROVED' &&
    claim.contactSharing?.finderConsented === true &&
    (isClaimant || isFinder);

  const canAccessContact = canAccessApprovedContact || isFinderInitiatedShared;

  const safeUserSummary = (userDoc) =>
    userDoc && typeof userDoc === 'object' && userDoc._id
      ? {
          _id: userDoc._id,
          name: userDoc.name,
          profileImage: {
            url: userDoc.profileImage?.url || '',
          },
        }
      : userDoc;

  const handover = handoverDoc
    ? {
        _id: handoverDoc._id,
        itemId: handoverDoc.itemId,
        lostItemId: handoverDoc.lostItemId,
        claimId: handoverDoc.claimId,
        finderId: handoverDoc.finderId,
        ownerId: handoverDoc.ownerId,
        finderConfirmed: Boolean(handoverDoc.finderConfirmed),
        ownerWillCollect: Boolean(handoverDoc.ownerWillCollect),
        ownerWillCollectAt: handoverDoc.ownerWillCollectAt || null,
        ownerConfirmed: Boolean(handoverDoc.ownerConfirmed),
        finderConfirmedAt: handoverDoc.finderConfirmedAt || null,
        ownerConfirmedAt: handoverDoc.ownerConfirmedAt || null,
        handoverLocation: handoverDoc.handoverLocation || '',
        notes: handoverDoc.notes || '',
        status: handoverDoc.status,
        completedAt: handoverDoc.completedAt || null,
      }
    : null;

  return {
    _id: claim._id,
    lostItemId:
      claim.lostItemId && typeof claim.lostItemId === 'object' && claim.lostItemId.itemName
        ? serializePublicItem(claim.lostItemId)
        : claim.lostItemId,
    foundItemId:
      claim.foundItemId &&
      typeof claim.foundItemId === 'object' &&
      claim.foundItemId.itemName
        ? serializePublicItem(claim.foundItemId)
        : claim.foundItemId,
    claimantId: safeUserSummary(claim.claimantId),
    finderId: safeUserSummary(claim.finderId),
    initiatedBy: claim.initiatedBy || 'CLAIMANT',
    finderNote: claim.finderNote || '',
    submittedEvidence: {
      ownershipDescription: claim.submittedEvidence?.ownershipDescription || '',
      distinctiveInfo: claim.submittedEvidence?.distinctiveInfo || '',
      additionalImages,
      supportingDocuments,
    },
    verificationStatus: claim.verificationStatus,
    decision: claim.decision,
    reviewRemarks: claim.reviewRemarks,
    reviewedAt: claim.reviewedAt,
    contactSharing: {
      finderConsented: Boolean(claim.contactSharing?.finderConsented),
      preferredHandoverLocation: canAccessContact
        ? claim.contactSharing?.preferredHandoverLocation || ''
        : '',
      sharedPhone: canAccessContact ? claim.contactSharing?.sharedPhone || '' : '',
      sharedAt: canAccessContact ? claim.contactSharing?.sharedAt || null : null,
      safetyTip:
        'Meet in a well-lit public place (such as a campus security desk, library lobby, or reception) and never share residential addresses.',
    },
    handover,
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
  };
};

export const submitClaim = async ({
  claimantId,
  lostItemId,
  foundItemId,
  ownershipDescription,
  distinctiveInfo,
  lostLocation = '',
  additionalImages = [],
  supportingDocuments = [],
}) => {
  const foundItem = await Item.findById(foundItemId);
  if (!foundItem) {
    throw new ApiError(404, 'Found item report not found');
  }

  if (foundItem.type !== 'FOUND') {
    throw new ApiError(400, 'foundItemId must reference a FOUND item report');
  }

  if (foundItem.userId.toString() === claimantId.toString()) {
    throw new ApiError(400, 'You cannot submit a claim for your own found item report');
  }

  if (!['ACTIVE', 'CLAIM_PENDING'].includes(foundItem.status)) {
    throw new ApiError(
      400,
      `This found item is no longer open for claims (current status: ${foundItem.status})`
    );
  }

  const existingActiveClaim = await Claim.findOne({
    claimantId,
    foundItemId,
    verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] },
  });

  if (existingActiveClaim) {
    throw new ApiError(
      409,
      'You already have an active claim for this found item report'
    );
  }

  let lostItem = null;
  if (lostItemId) {
    lostItem = await Item.findById(lostItemId);
    if (!lostItem) {
      throw new ApiError(404, 'Associated lost item report not found');
    }
    if (lostItem.type !== 'LOST') {
      throw new ApiError(400, 'lostItemId must reference a LOST item report');
    }
    if (lostItem.userId.toString() !== claimantId.toString()) {
      throw new ApiError(403, 'You can only submit claims linked to your own lost item report');
    }
    if (['RECOVERED', 'CLOSED'].includes(lostItem.status)) {
      throw new ApiError(
        400,
        `Cannot submit a claim using a lost item report with status ${lostItem.status}`
      );
    }
  } else {
    // Allow Person B to click "This is my item" directly without creating a separate lost report first
    lostItem = await Item.create({
      userId: claimantId,
      type: 'LOST',
      itemName: foundItem.itemName,
      category: foundItem.category,
      description: ownershipDescription,
      location: (lostLocation || foundItem.location || 'Reported via claim').trim(),
      date: foundItem.date || new Date(),
      privateDetails: {
        identifyingCharacteristics: distinctiveInfo || ownershipDescription,
        ownershipInfo: ownershipDescription,
      },
      status: 'CLAIM_PENDING',
    });
  }

  const claim = await Claim.create({
    lostItemId: lostItem._id,
    foundItemId,
    claimantId,
    finderId: foundItem.userId,
    initiatedBy: 'CLAIMANT',
    submittedEvidence: {
      ownershipDescription,
      distinctiveInfo: distinctiveInfo || '',
      additionalImages,
      supportingDocuments,
    },
    verificationStatus: 'PENDING',
    decision: 'NONE',
  });

  if (foundItem.status === 'ACTIVE') {
    foundItem.status = 'CLAIM_PENDING';
    await foundItem.save();
  }

  await notifyClaimReceived({
    finderId: foundItem.userId,
    itemId: foundItem._id,
    claimId: claim._id,
    itemName: foundItem.itemName,
  });

  return Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');
};

/**
 * Flow 2: Person A reported a LOST item; Person B clicks "I found this" and
 * shares their found details & contact info with Person A so Person A can verify & approve.
 */
export const submitFoundResponseForLostItem = async ({
  finderId,
  lostItemId,
  foundLocation,
  foundDate,
  finderNote = '',
  contactPhone = '',
  preferredHandoverLocation = '',
  publicImages = [],
}) => {
  const lostItem = await Item.findById(lostItemId);

  if (!lostItem) {
    throw new ApiError(404, 'Lost item report not found');
  }

  if (lostItem.type !== 'LOST') {
    throw new ApiError(400, 'Found responses can only be submitted on LOST item reports');
  }

  if (lostItem.userId.toString() === finderId.toString()) {
    throw new ApiError(400, 'You cannot mark your own lost report as found by someone else');
  }

  if (!['ACTIVE', 'CLAIM_PENDING'].includes(lostItem.status)) {
    throw new ApiError(
      400,
      `This lost item report is no longer open (current status: ${lostItem.status})`
    );
  }

  const existingActive = await Claim.findOne({
    lostItemId,
    finderId,
    verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] },
  });

  if (existingActive) {
    throw new ApiError(
      409,
      'You have already reported finding this lost item.'
    );
  }

  const finderUser = await User.findById(finderId);
  const phoneToShare = (contactPhone || finderUser?.phone || '').trim();
  const safeFinderNote = finderNote.trim();

  const foundItem = await Item.create({
    userId: finderId,
    type: 'FOUND',
    itemName: lostItem.itemName,
    category: lostItem.category,
    description:
      safeFinderNote.length >= 5
        ? safeFinderNote
        : `Found item reported in response to lost listing: ${lostItem.itemName}`,
    location: foundLocation,
    date: foundDate || new Date(),
    publicImages,
    status: 'CLAIMED',
  });

  const ownershipDescription =
    safeFinderNote.length >= 10
      ? safeFinderNote
      : `Found "${lostItem.itemName}" at ${foundLocation}. ${safeFinderNote}`.trim();

  const distinctiveInfo = [
    `Found location: ${foundLocation}`,
    phoneToShare ? `Finder contact: ${phoneToShare}` : '',
    preferredHandoverLocation
      ? `Suggested handover place: ${preferredHandoverLocation}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const copiedFoundPhotos = publicImages.map((img) => ({
    data: img.data,
    contentType: img.contentType,
    filename: img.filename || '',
    size: img.size,
  }));

  const handoverPlace = (preferredHandoverLocation || foundLocation).trim();

  // In Flow 2, the finder has already confirmed they have the item and shared handover details;
  // no extra approval/rejection step is needed from the lost item owner.
  const claim = await Claim.create({
    lostItemId: lostItem._id,
    foundItemId: foundItem._id,
    claimantId: lostItem.userId,
    finderId,
    initiatedBy: 'FINDER',
    finderNote: safeFinderNote,
    submittedEvidence: {
      ownershipDescription,
      distinctiveInfo,
      additionalImages: copiedFoundPhotos,
      supportingDocuments: [],
    },
    contactSharing: {
      finderConsented: Boolean(phoneToShare || handoverPlace),
      sharedPhone: phoneToShare,
      preferredHandoverLocation: handoverPlace,
      sharedAt: new Date(),
    },
    verificationStatus: 'APPROVED',
    decision: 'APPROVED',
    reviewedAt: new Date(),
  });

  if (lostItem.status === 'ACTIVE') {
    lostItem.status = 'CLAIM_PENDING';
    await lostItem.save();
  }

  const handover = await Handover.create({
    itemId: foundItem._id,
    lostItemId: lostItem._id,
    claimId: claim._id,
    finderId,
    ownerId: lostItem.userId,
    handoverLocation: handoverPlace,
    notes: safeFinderNote,
    status: 'INITIATED',
  });

  await notifyFoundResponseReceived({
    ownerId: lostItem.userId,
    itemId: lostItem._id,
    claimId: claim._id,
    itemName: lostItem.itemName,
  });

  const populated = await Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');

  return { claim: populated, handover };
};

export const reviewClaimDecision = async ({
  claimId,
  reviewerId,
  verificationStatus,
  reviewRemarks = '',
  shareContact = false,
  contactPhone = '',
  preferredHandoverLocation = '',
}) => {
  const claim = await Claim.findById(claimId).select(
    '+submittedEvidence.additionalImages.data +submittedEvidence.supportingDocuments.data'
  );
  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  // Flow 1 (CLAIMANT initiated on FOUND item): finderId reviews.
  // Flow 2 (FINDER initiated on LOST item): lost item owner (claimantId) verifies & approves.
  const expectedReviewerId =
    claim.initiatedBy === 'FINDER' ? claim.claimantId : claim.finderId;

  if (expectedReviewerId.toString() !== reviewerId.toString()) {
    throw new ApiError(
      403,
      claim.initiatedBy === 'FINDER'
        ? 'Only the lost item owner can verify and approve this found response'
        : 'Only the finder of this item can review and decide this claim'
    );
  }

  if (['APPROVED', 'REJECTED', 'CANCELLED'].includes(claim.verificationStatus)) {
    throw new ApiError(
      400,
      `Claim has already been finalized with status ${claim.verificationStatus}`
    );
  }

  const [foundItem, lostItem] = await Promise.all([
    Item.findById(claim.foundItemId),
    Item.findById(claim.lostItemId),
  ]);

  if (!foundItem) {
    throw new ApiError(404, 'Associated found item no longer exists');
  }

  let handoverDoc = null;

  if (verificationStatus === 'UNDER_REVIEW') {
    claim.verificationStatus = 'UNDER_REVIEW';
    if (reviewRemarks) claim.reviewRemarks = reviewRemarks;
    await claim.save();
  } else if (verificationStatus === 'APPROVED') {
    const existingApproved = await Claim.findOne({
      foundItemId: claim.foundItemId,
      verificationStatus: 'APPROVED',
      _id: { $ne: claim._id },
    });

    if (existingApproved) {
      throw new ApiError(
        409,
        'Another claim has already been approved for this found item'
      );
    }

    claim.verificationStatus = 'APPROVED';
    claim.decision = 'APPROVED';
    claim.reviewRemarks = reviewRemarks;
    claim.reviewedAt = new Date();

    const reviewer = await User.findById(reviewerId);
    const handoverPlace =
      (preferredHandoverLocation || claim.contactSharing?.preferredHandoverLocation || '').trim();
    const explicitPhone = (contactPhone || '').trim();

    if (shareContact) {
      const phoneToShare = explicitPhone || reviewer?.phone?.trim() || claim.contactSharing?.sharedPhone || '';
      if (!phoneToShare) {
        throw new ApiError(
          400,
          'A phone number is required to share contact details (update your profile phone or provide contactPhone)'
        );
      }

      claim.contactSharing = {
        finderConsented: true,
        sharedPhone: phoneToShare,
        preferredHandoverLocation: handoverPlace,
        sharedAt: new Date(),
      };
    } else if (handoverPlace || explicitPhone) {
      claim.contactSharing = {
        finderConsented: Boolean(explicitPhone || claim.contactSharing?.finderConsented),
        sharedPhone: explicitPhone || claim.contactSharing?.sharedPhone || '',
        preferredHandoverLocation: handoverPlace,
        sharedAt: new Date(),
      };
    }

    await claim.save();

    foundItem.status = 'CLAIMED';
    await foundItem.save();

    if (lostItem && lostItem.status === 'ACTIVE') {
      lostItem.status = 'CLAIM_PENDING';
      await lostItem.save();
    }

    // Automatically create the Handover record upon approval (no extra initiate step needed)
    handoverDoc = await Handover.findOne({ claimId: claim._id });
    if (!handoverDoc) {
      handoverDoc = await Handover.create({
        itemId: foundItem._id,
        lostItemId: claim.lostItemId,
        claimId: claim._id,
        finderId: claim.finderId,
        ownerId: claim.claimantId,
        handoverLocation: claim.contactSharing?.preferredHandoverLocation || handoverPlace || '',
        notes: reviewRemarks || '',
        status: 'INITIATED',
      });
    }

    const notifyRecipientId =
      claim.initiatedBy === 'FINDER' ? claim.finderId : claim.claimantId;

    await notifyClaimDecision({
      claimantId: notifyRecipientId,
      itemId: foundItem._id,
      claimId: claim._id,
      itemName: foundItem.itemName,
      approved: true,
    });

    if (claim.contactSharing?.finderConsented) {
      await notifyContactShared({
        claimantId: notifyRecipientId,
        itemId: foundItem._id,
        claimId: claim._id,
        itemName: foundItem.itemName,
      });
    }
  } else if (verificationStatus === 'REJECTED') {
    claim.verificationStatus = 'REJECTED';
    claim.decision = 'REJECTED';
    claim.reviewRemarks = reviewRemarks;
    claim.reviewedAt = new Date();
    await claim.save();

    const remainingActiveClaims = await Claim.countDocuments({
      foundItemId: claim.foundItemId,
      verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW'] },
    });

    if (remainingActiveClaims === 0 && foundItem.status === 'CLAIM_PENDING') {
      foundItem.status = 'ACTIVE';
      await foundItem.save();
    }

    if (claim.initiatedBy === 'FINDER' && lostItem && lostItem.status === 'CLAIM_PENDING') {
      const remainingLostClaims = await Claim.countDocuments({
        lostItemId: claim.lostItemId,
        verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] },
      });
      if (remainingLostClaims === 0) {
        lostItem.status = 'ACTIVE';
        await lostItem.save();
      }
    }

    const notifyRecipientId =
      claim.initiatedBy === 'FINDER' ? claim.finderId : claim.claimantId;

    await notifyClaimDecision({
      claimantId: notifyRecipientId,
      itemId: foundItem._id,
      claimId: claim._id,
      itemName: foundItem.itemName,
      approved: false,
    });
  }

  const populated = await Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');

  if (!handoverDoc) {
    handoverDoc = await Handover.findOne({ claimId: claim._id });
  }

  return { claim: populated, handover: handoverDoc };
};

export const updateContactSharingConsent = async ({
  claimId,
  finderId,
  finderConsented,
  contactPhone = '',
  preferredHandoverLocation = '',
}) => {
  const claim = await Claim.findById(claimId)
    .select('+submittedEvidence.additionalImages.data +submittedEvidence.supportingDocuments.data')
    .populate('foundItemId');
  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  const expectedSharerId =
    claim.initiatedBy === 'FINDER' ? claim.claimantId : claim.finderId;

  if (
    expectedSharerId.toString() !== finderId.toString() &&
    claim.finderId.toString() !== finderId.toString()
  ) {
    throw new ApiError(403, 'Only the reviewer or finder can manage contact sharing for this claim');
  }

  if (claim.verificationStatus !== 'APPROVED') {
    throw new ApiError(
      400,
      'Contact details can only be shared after the claim is APPROVED'
    );
  }

  if (finderConsented) {
    const sharer = await User.findById(finderId);
    const phoneToShare = (contactPhone || sharer?.phone || '').trim();
    if (!phoneToShare) {
      throw new ApiError(
        400,
        'A phone number is required to share contact details'
      );
    }

    claim.contactSharing = {
      finderConsented: true,
      sharedPhone: phoneToShare,
      preferredHandoverLocation:
        preferredHandoverLocation || claim.contactSharing?.preferredHandoverLocation || '',
      sharedAt: new Date(),
    };
  } else {
    claim.contactSharing = {
      finderConsented: false,
      sharedPhone: '',
      preferredHandoverLocation: '',
      sharedAt: null,
    };
  }

  await claim.save();

  if (finderConsented && preferredHandoverLocation) {
    await Handover.findOneAndUpdate(
      { claimId: claim._id },
      { $set: { handoverLocation: preferredHandoverLocation } }
    );
  }

  if (finderConsented) {
    const recipient = claim.initiatedBy === 'FINDER' ? claim.finderId : claim.claimantId;
    await notifyContactShared({
      claimantId: recipient,
      itemId: claim.foundItemId?._id || claim.foundItemId,
      claimId: claim._id,
      itemName: claim.foundItemId?.itemName || 'Found Item',
    });
  }

  const populated = await Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');

  const handover = await Handover.findOne({ claimId: claim._id });
  return { claim: populated, handover };
};

export const cancelClaimByClaimant = async ({ claimId, claimantId }) => {
  const claim = await Claim.findById(claimId).select(
    '+submittedEvidence.additionalImages.data +submittedEvidence.supportingDocuments.data'
  );
  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  const initiatorId =
    claim.initiatedBy === 'FINDER' ? claim.finderId : claim.claimantId;

  if (initiatorId.toString() !== claimantId.toString()) {
    throw new ApiError(403, 'Only the user who submitted this response can cancel it');
  }

  if (!['PENDING', 'UNDER_REVIEW'].includes(claim.verificationStatus)) {
    throw new ApiError(
      400,
      `Cannot cancel a claim with status ${claim.verificationStatus}`
    );
  }

  claim.verificationStatus = 'CANCELLED';
  await claim.save();

  const remainingActiveClaims = await Claim.countDocuments({
    foundItemId: claim.foundItemId,
    verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW'] },
  });

  if (remainingActiveClaims === 0) {
    await Item.findOneAndUpdate(
      { _id: claim.foundItemId, status: 'CLAIM_PENDING' },
      { $set: { status: 'ACTIVE' } }
    );
  }

  if (claim.initiatedBy === 'FINDER') {
    const remainingLost = await Claim.countDocuments({
      lostItemId: claim.lostItemId,
      verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] },
    });
    if (remainingLost === 0) {
      await Item.findOneAndUpdate(
        { _id: claim.lostItemId, status: 'CLAIM_PENDING' },
        { $set: { status: 'ACTIVE' } }
      );
    }
  }

  const populated = await Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');

  return { claim: populated, handover: null };
};
