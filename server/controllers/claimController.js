import Claim from '../models/Claim.js';
import Handover from '../models/Handover.js';
import ApiError from '../utils/ApiError.js';
import {
  attachHandoversToClaims,
  cancelClaimByClaimant,
  reviewClaimDecision,
  serializeClaim,
  submitClaim,
  submitFoundResponseForLostItem,
  updateContactSharingConsent,
} from '../services/verificationService.js';

const parseEvidenceFields = (body) => {
  let evidence = body.submittedEvidence;
  if (typeof evidence === 'string') {
    try {
      evidence = JSON.parse(evidence);
    } catch {
      evidence = {};
    }
  }
  if (!evidence || typeof evidence !== 'object') {
    evidence = {};
  }

  return {
    ownershipDescription:
      body.ownershipDescription ?? evidence.ownershipDescription ?? '',
    distinctiveInfo: body.distinctiveInfo ?? evidence.distinctiveInfo ?? '',
  };
};

const mapEvidenceFiles = (files = []) =>
  files.map((file) => ({
    data: file.buffer,
    contentType: file.mimetype,
    filename: file.originalname || '',
    size: file.size,
  }));

export const createClaim = async (req, res, next) => {
  try {
    const { ownershipDescription, distinctiveInfo } = parseEvidenceFields(req.body);

    if (!ownershipDescription || ownershipDescription.trim().length < 10) {
      return next(
        new ApiError(
          400,
          'Ownership description is required and must be at least 10 characters'
        )
      );
    }

    const additionalImages = mapEvidenceFiles(req.files?.additionalImages);
    const supportingDocuments = mapEvidenceFiles(req.files?.supportingDocuments);

    const claim = await submitClaim({
      claimantId: req.user._id,
      lostItemId: req.body.lostItemId || undefined,
      foundItemId: req.body.foundItemId,
      ownershipDescription: ownershipDescription.trim(),
      distinctiveInfo: distinctiveInfo.trim(),
      lostLocation: req.body.lostLocation || '',
      additionalImages,
      supportingDocuments,
    });

    return res.status(201).json({
      success: true,
      message: 'Ownership claim submitted successfully',
      claim: serializeClaim(claim, req.user._id),
    });
  } catch (error) {
    return next(error);
  }
};

export const createFoundResponse = async (req, res, next) => {
  try {
    const publicImages = mapEvidenceFiles(req.files?.publicImages);

    const { claim, handover } = await submitFoundResponseForLostItem({
      finderId: req.user._id,
      lostItemId: req.body.lostItemId,
      foundLocation: req.body.foundLocation,
      foundDate: req.body.foundDate || undefined,
      finderNote: req.body.finderNote || '',
      contactPhone: req.body.contactPhone || '',
      preferredHandoverLocation: req.body.preferredHandoverLocation || '',
      publicImages,
    });

    return res.status(201).json({
      success: true,
      message:
        'Marked as found! Handover details shared with the owner.',
      claim: serializeClaim(claim, req.user._id, handover),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyClaims = async (req, res, next) => {
  try {
    // Claims/responses initiated by the current user:
    // - Flow 1: CLAIMANT on a FOUND item
    // - Flow 2: FINDER responding "I found this" on a LOST item
    const filter = {
      $or: [
        { claimantId: req.user._id, initiatedBy: { $ne: 'FINDER' } },
        { finderId: req.user._id, initiatedBy: 'FINDER' },
      ],
    };
    if (req.query.status) filter.verificationStatus = req.query.status;

    const claims = await Claim.find(filter)
      .populate('lostItemId')
      .populate('foundItemId')
      .populate('claimantId', 'name profileImage.url')
      .populate('finderId', 'name profileImage.url')
      .sort({ createdAt: -1 });

    const withHandovers = await attachHandoversToClaims(claims);

    return res.status(200).json({
      success: true,
      claims: withHandovers.map(({ claim, handover }) =>
        serializeClaim(claim, req.user._id, handover)
      ),
    });
  } catch (error) {
    return next(error);
  }
};

export const getReceivedClaims = async (req, res, next) => {
  try {
    // Claims/responses needing the current user's verification:
    // - Flow 1: FINDER of a FOUND item reviewing claimant's ownership claim
    // - Flow 2: OWNER (claimantId) of a LOST item verifying finder's "I found this" response
    const filter = {
      $or: [
        { finderId: req.user._id, initiatedBy: { $ne: 'FINDER' } },
        { claimantId: req.user._id, initiatedBy: 'FINDER' },
      ],
    };
    if (req.query.status) filter.verificationStatus = req.query.status;

    const claims = await Claim.find(filter)
      .populate('lostItemId')
      .populate('foundItemId')
      .populate('claimantId', 'name profileImage.url')
      .populate('finderId', 'name profileImage.url')
      .sort({ createdAt: -1 });

    const withHandovers = await attachHandoversToClaims(claims);

    return res.status(200).json({
      success: true,
      claims: withHandovers.map(({ claim, handover }) =>
        serializeClaim(claim, req.user._id, handover)
      ),
    });
  } catch (error) {
    return next(error);
  }
};

export const getClaimById = async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .populate('lostItemId')
      .populate('foundItemId')
      .populate('claimantId', 'name profileImage.url')
      .populate('finderId', 'name profileImage.url');

    if (!claim) {
      return next(new ApiError(404, 'Claim not found'));
    }

    const userIdStr = req.user._id.toString();
    const isClaimant = claim.claimantId._id.toString() === userIdStr;
    const isFinder = claim.finderId._id.toString() === userIdStr;

    if (!isClaimant && !isFinder) {
      return next(
        new ApiError(403, 'You are not authorized to view this ownership claim')
      );
    }

    const [withHandover] = await attachHandoversToClaims([claim]);

    return res.status(200).json({
      success: true,
      claim: serializeClaim(withHandover.claim, req.user._id, withHandover.handover),
    });
  } catch (error) {
    return next(error);
  }
};

const serveClaimEvidenceFile = (field) => async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.id).select(
      `+submittedEvidence.${field}.data`
    );

    if (!claim) {
      return next(new ApiError(404, 'Claim not found'));
    }

    const userIdStr = req.user._id.toString();
    const isAuthorized =
      claim.claimantId.toString() === userIdStr ||
      claim.finderId.toString() === userIdStr;

    if (!isAuthorized) {
      return next(
        new ApiError(403, 'You are not authorized to access private claim evidence')
      );
    }

    const file = claim.submittedEvidence?.[field]?.id(req.params.fileId);
    if (!file || !file.data) {
      return next(new ApiError(404, 'Evidence file not found'));
    }

    res.set('Cache-Control', 'private, no-store');
    res.set('Content-Type', file.contentType);
    return res.status(200).send(file.data);
  } catch (error) {
    return next(error);
  }
};

export const getClaimEvidenceImage = serveClaimEvidenceFile('additionalImages');
export const getClaimEvidenceDocument = serveClaimEvidenceFile('supportingDocuments');

export const reviewClaim = async (req, res, next) => {
  try {
    const { claim, handover } = await reviewClaimDecision({
      claimId: req.params.id,
      reviewerId: req.user._id,
      verificationStatus: req.body.verificationStatus,
      reviewRemarks: req.body.reviewRemarks || '',
      shareContact: Boolean(req.body.shareContact),
      contactPhone: req.body.contactPhone || '',
      preferredHandoverLocation: req.body.preferredHandoverLocation || '',
    });

    return res.status(200).json({
      success: true,
      message:
        claim.verificationStatus === 'APPROVED'
          ? 'Approved and handover details shared — ready for handover confirmation.'
          : `Claim updated to ${claim.verificationStatus}`,
      claim: serializeClaim(claim, req.user._id, handover),
    });
  } catch (error) {
    return next(error);
  }
};

export const shareContactForClaim = async (req, res, next) => {
  try {
    const { claim, handover } = await updateContactSharingConsent({
      claimId: req.params.id,
      finderId: req.user._id,
      finderConsented: Boolean(req.body.finderConsented),
      contactPhone: req.body.contactPhone || '',
      preferredHandoverLocation: req.body.preferredHandoverLocation || '',
    });

    return res.status(200).json({
      success: true,
      message: claim.contactSharing.finderConsented
        ? 'Contact details shared'
        : 'Contact sharing revoked',
      claim: serializeClaim(claim, req.user._id, handover),
    });
  } catch (error) {
    return next(error);
  }
};

export const cancelClaim = async (req, res, next) => {
  try {
    const { claim, handover } = await cancelClaimByClaimant({
      claimId: req.params.id,
      claimantId: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Claim cancelled successfully',
      claim: serializeClaim(claim, req.user._id, handover),
    });
  } catch (error) {
    return next(error);
  }
};
