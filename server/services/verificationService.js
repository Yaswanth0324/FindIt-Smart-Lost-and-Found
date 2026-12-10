import Claim from '../models/Claim.js';
import Item from '../models/Item.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { serializePublicItem } from '../controllers/itemController.js';
import {
  notifyClaimDecision,
  notifyClaimReceived,
  notifyContactShared,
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
 * Serializes a Claim safely for the claimant or finder.
 * - Never exposes either item's privateDetails or privateImages.
 * - Never exposes raw Buffer data in JSON responses.
 * - Exposes finderContact ONLY after approval AND explicit finder consent.
 */
export const serializeClaim = (claim, viewerUserId) => {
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

  const canAccessFinderContact =
    claim.verificationStatus === 'APPROVED' &&
    claim.contactSharing?.finderConsented === true &&
    (isClaimant || isFinder);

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
      preferredHandoverLocation: canAccessFinderContact
        ? claim.contactSharing?.preferredHandoverLocation || ''
        : '',
      sharedPhone: canAccessFinderContact ? claim.contactSharing?.sharedPhone || '' : '',
      sharedAt: canAccessFinderContact ? claim.contactSharing?.sharedAt || null : null,
      safetyTip:
        'Meet in a well-lit public place (such as a campus security desk, library lobby, or reception) and never share residential addresses.',
    },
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
  additionalImages = [],
  supportingDocuments = [],
}) => {
  const [lostItem, foundItem] = await Promise.all([
    Item.findById(lostItemId),
    Item.findById(foundItemId),
  ]);

  if (!lostItem) {
    throw new ApiError(404, 'Associated lost item report not found');
  }

  if (!foundItem) {
    throw new ApiError(404, 'Found item report not found');
  }

  if (lostItem.type !== 'LOST') {
    throw new ApiError(400, 'lostItemId must reference a LOST item report');
  }

  if (foundItem.type !== 'FOUND') {
    throw new ApiError(400, 'foundItemId must reference a FOUND item report');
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

  const claim = await Claim.create({
    lostItemId,
    foundItemId,
    claimantId,
    finderId: foundItem.userId,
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

  // Only the finder of the found item can evaluate and decide the claim
  if (claim.finderId.toString() !== reviewerId.toString()) {
    throw new ApiError(403, 'Only the finder of this item can review and decide this claim');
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

    if (shareContact) {
      const finder = await User.findById(reviewerId);
      const phoneToShare = (contactPhone || finder?.phone || '').trim();
      if (!phoneToShare) {
        throw new ApiError(
          400,
          'A phone number is required to share contact details (update your profile phone or provide contactPhone)'
        );
      }

      claim.contactSharing = {
        finderConsented: true,
        sharedPhone: phoneToShare,
        preferredHandoverLocation: preferredHandoverLocation || '',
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

    await notifyClaimDecision({
      claimantId: claim.claimantId,
      itemId: foundItem._id,
      claimId: claim._id,
      itemName: foundItem.itemName,
      approved: true,
    });

    if (claim.contactSharing.finderConsented) {
      await notifyContactShared({
        claimantId: claim.claimantId,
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

    await notifyClaimDecision({
      claimantId: claim.claimantId,
      itemId: foundItem._id,
      claimId: claim._id,
      itemName: foundItem.itemName,
      approved: false,
    });
  }

  return Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');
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

  if (claim.finderId.toString() !== finderId.toString()) {
    throw new ApiError(403, 'Only the finder can manage contact sharing for this claim');
  }

  if (claim.verificationStatus !== 'APPROVED') {
    throw new ApiError(
      400,
      'Contact details can only be shared after the claim is APPROVED'
    );
  }

  if (finderConsented) {
    const finder = await User.findById(finderId);
    const phoneToShare = (contactPhone || finder?.phone || '').trim();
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

  if (finderConsented) {
    await notifyContactShared({
      claimantId: claim.claimantId,
      itemId: claim.foundItemId?._id || claim.foundItemId,
      claimId: claim._id,
      itemName: claim.foundItemId?.itemName || 'Found Item',
    });
  }

  return Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');
};

export const cancelClaimByClaimant = async ({ claimId, claimantId }) => {
  const claim = await Claim.findById(claimId).select(
    '+submittedEvidence.additionalImages.data +submittedEvidence.supportingDocuments.data'
  );
  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  if (claim.claimantId.toString() !== claimantId.toString()) {
    throw new ApiError(403, 'Only the claimant can cancel this claim');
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

  return Claim.findById(claim._id)
    .populate('lostItemId')
    .populate('foundItemId')
    .populate('claimantId', 'name profileImage.url')
    .populate('finderId', 'name profileImage.url');
};
