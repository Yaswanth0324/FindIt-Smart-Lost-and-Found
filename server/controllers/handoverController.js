import Claim from '../models/Claim.js';
import Handover from '../models/Handover.js';
import Item from '../models/Item.js';
import ApiError from '../utils/ApiError.js';
import { createNotification, notifyHandoverConfirmed } from '../services/notificationService.js';

export const initiateHandover = async (req, res, next) => {
  try {
    const { claimId, handoverLocation = '', notes = '' } = req.body;

    const claim = await Claim.findById(claimId).populate('foundItemId');
    if (!claim) {
      return next(new ApiError(404, 'Claim not found'));
    }

    const userIdStr = req.user._id.toString();
    const isFinder = claim.finderId.toString() === userIdStr;
    const isOwner = claim.claimantId.toString() === userIdStr;

    if (!isFinder && !isOwner) {
      return next(
        new ApiError(403, 'You are not authorized to initiate handover for this claim')
      );
    }

    if (claim.verificationStatus !== 'APPROVED') {
      return next(
        new ApiError(400, 'Handover can only be initiated for APPROVED claims')
      );
    }

    const existingHandover = await Handover.findOne({ claimId });
    if (existingHandover) {
      return next(
        new ApiError(409, 'A handover record already exists for this claim')
      );
    }

    const handover = await Handover.create({
      itemId: claim.foundItemId._id || claim.foundItemId,
      lostItemId: claim.lostItemId,
      claimId: claim._id,
      finderId: claim.finderId,
      ownerId: claim.claimantId,
      handoverLocation:
        handoverLocation || claim.contactSharing?.preferredHandoverLocation || '',
      notes,
      status: 'INITIATED',
    });

    const populated = await Handover.findById(handover._id)
      .populate('itemId', 'itemName category location date status type')
      .populate('lostItemId', 'itemName category location date status type')
      .populate('finderId', 'name profileImage')
      .populate('ownerId', 'name profileImage');

    return res.status(201).json({
      success: true,
      message: 'Handover initiated successfully',
      handover: populated,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyHandovers = async (req, res, next) => {
  try {
    const filter = {
      $or: [{ finderId: req.user._id }, { ownerId: req.user._id }],
    };

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const handovers = await Handover.find(filter)
      .populate('itemId', 'itemName category location date status type')
      .populate('lostItemId', 'itemName category location date status type')
      .populate('finderId', 'name profileImage')
      .populate('ownerId', 'name profileImage')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      handovers,
    });
  } catch (error) {
    return next(error);
  }
};

export const getHandoverById = async (req, res, next) => {
  try {
    const handover = await Handover.findById(req.params.id)
      .populate('itemId', 'itemName category location date status type')
      .populate('lostItemId', 'itemName category location date status type')
      .populate('finderId', 'name profileImage')
      .populate('ownerId', 'name profileImage');

    if (!handover) {
      return next(new ApiError(404, 'Handover record not found'));
    }

    const userIdStr = req.user._id.toString();
    const isParty =
      handover.finderId._id.toString() === userIdStr ||
      handover.ownerId._id.toString() === userIdStr;

    if (!isParty) {
      return next(new ApiError(403, 'You are not authorized to view this handover'));
    }

    return res.status(200).json({
      success: true,
      handover,
    });
  } catch (error) {
    return next(error);
  }
};

export const confirmHandover = async (req, res, next) => {
  try {
    const handover = await Handover.findById(req.params.id).populate('itemId', 'itemName');

    if (!handover) {
      return next(new ApiError(404, 'Handover record not found'));
    }

    const userIdStr = req.user._id.toString();
    const isFinder = handover.finderId.toString() === userIdStr;
    const isOwner = handover.ownerId.toString() === userIdStr;

    if (!isFinder && !isOwner) {
      return next(
        new ApiError(403, 'You are not authorized to confirm this handover')
      );
    }

    if (handover.status === 'COMPLETED') {
      return next(new ApiError(400, 'This handover has already been completed'));
    }

    if (isFinder && !handover.finderConfirmed) {
      handover.finderConfirmed = true;
      handover.finderConfirmedAt = new Date();
    }

    if (isOwner && !handover.ownerConfirmed) {
      handover.ownerConfirmed = true;
      handover.ownerConfirmedAt = new Date();
    }

    const itemName = handover.itemId?.itemName || 'Item';
    const foundItemId = handover.itemId?._id || handover.itemId;

    if (handover.finderConfirmed && handover.ownerConfirmed) {
      handover.status = 'COMPLETED';
      handover.completedAt = new Date();
      await handover.save();

      // Mark both found and lost items RECOVERED only after both parties confirm
      await Promise.all([
        Item.findByIdAndUpdate(foundItemId, { $set: { status: 'RECOVERED' } }),
        Item.findByIdAndUpdate(handover.lostItemId, { $set: { status: 'RECOVERED' } }),
      ]);

      await Promise.all([
        notifyHandoverConfirmed({
          recipientUserId: handover.finderId,
          itemId: foundItemId,
          claimId: handover.claimId,
          handoverId: handover._id,
          itemName,
          completed: true,
        }),
        notifyHandoverConfirmed({
          recipientUserId: handover.ownerId,
          itemId: foundItemId,
          claimId: handover.claimId,
          handoverId: handover._id,
          itemName,
          completed: true,
        }),
      ]);
    } else {
      handover.status = 'PARTIALLY_CONFIRMED';
      await handover.save();

      const otherPartyId = isFinder ? handover.ownerId : handover.finderId;
      await notifyHandoverConfirmed({
        recipientUserId: otherPartyId,
        itemId: foundItemId,
        claimId: handover.claimId,
        handoverId: handover._id,
        itemName,
        completed: false,
      });
    }

    const populated = await Handover.findById(handover._id)
      .populate('itemId', 'itemName category location date status type')
      .populate('lostItemId', 'itemName category location date status type')
      .populate('finderId', 'name profileImage')
      .populate('ownerId', 'name profileImage');

    return res.status(200).json({
      success: true,
      message:
        populated.status === 'COMPLETED'
          ? 'Handover completed by both parties; item marked as RECOVERED'
          : 'Your handover confirmation has been recorded; awaiting confirmation from the other party',
      handover: populated,
    });
  } catch (error) {
    return next(error);
  }
};

export const markOwnerWillCollect = async (req, res, next) => {
  try {
    const handover = await Handover.findById(req.params.id).populate('itemId', 'itemName');

    if (!handover) {
      return next(new ApiError(404, 'Handover record not found'));
    }

    if (handover.ownerId.toString() !== req.user._id.toString()) {
      return next(
        new ApiError(403, 'Only the item owner can confirm they will come and collect')
      );
    }

    if (handover.status === 'COMPLETED') {
      return next(new ApiError(400, 'This handover has already been completed'));
    }

    if (!handover.ownerWillCollect) {
      handover.ownerWillCollect = true;
      handover.ownerWillCollectAt = new Date();
      await handover.save();

      const itemName = handover.itemId?.itemName || 'Item';
      const locText = handover.handoverLocation
        ? ` at ${handover.handoverLocation}`
        : '';

      await createNotification({
        userId: handover.finderId,
        type: 'HANDOVER_CONFIRMED',
        title: 'Owner Coming to Collect',
        message: `The owner confirmed they will come and collect "${itemName}"${locText}.`,
        relatedItemId: handover.itemId?._id || handover.itemId,
        relatedClaimId: handover.claimId,
        relatedHandoverId: handover._id,
      });
    }

    const populated = await Handover.findById(handover._id)
      .populate('itemId', 'itemName category location date status type')
      .populate('lostItemId', 'itemName category location date status type')
      .populate('finderId', 'name profileImage')
      .populate('ownerId', 'name profileImage');

    return res.status(200).json({
      success: true,
      message: 'Marked that you will come and collect the item',
      handover: populated,
    });
  } catch (error) {
    return next(error);
  }
};
