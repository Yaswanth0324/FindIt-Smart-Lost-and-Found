import mongoose from 'mongoose';
import Item from '../models/Item.js';
import ApiError from '../utils/ApiError.js';
import { findMatchesForItem } from '../services/matchingService.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Normalizes privateDetails regardless of whether submitted as JSON or multipart form fields.
 */
const parsePrivateDetails = (body) => {
  let parsed = body.privateDetails;

  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = {};
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    parsed = {};
  }

  return {
    identifyingCharacteristics:
      parsed.identifyingCharacteristics ?? body.identifyingCharacteristics ?? '',
    ownershipInfo: parsed.ownershipInfo ?? body.ownershipInfo ?? '',
    supportingEvidence: parsed.supportingEvidence ?? body.supportingEvidence ?? '',
    exactLocationNote: parsed.exactLocationNote ?? body.exactLocationNote ?? '',
  };
};

const mapUploadedFiles = (files = []) =>
  files.map((file) => ({
    data: file.buffer,
    contentType: file.mimetype,
    filename: file.originalname || '',
    size: file.size,
  }));

const serializeMediaMetadata = (files = [], baseUrl) =>
  files.map((file) => ({
    _id: file._id,
    contentType: file.contentType,
    filename: file.filename || '',
    size: file.size,
    url: `${baseUrl}/${file._id}`,
  }));

/**
 * Public item serializer strictly strips privateDetails and privateImages.
 */
export const serializePublicItem = (item) => {
  const reporter =
    item.userId && typeof item.userId === 'object' && item.userId._id
      ? {
          _id: item.userId._id,
          name: item.userId.name,
          profileImage: {
            url: item.userId.profileImage?.url || '',
          },
        }
      : item.userId;

  return {
    _id: item._id,
    userId: reporter,
    type: item.type,
    itemName: item.itemName,
    category: item.category,
    description: item.description,
    location: item.location,
    date: item.date,
    // Hide FOUND item images from public responses to prevent fraudulent claims
    publicImages:
      item.type === 'FOUND'
        ? []
        : serializeMediaMetadata(
            item.publicImages || [],
            `/api/items/${item._id}/public-images`
          ),
    status: item.status,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
};

/**
 * Owner serializer includes privateDetails and protected private image endpoints.
 */
export const serializeOwnerItem = (item) => {
  const base = serializePublicItem(item);

  return {
    ...base,
    publicImages: serializeMediaMetadata(
      item.publicImages || [],
      `/api/items/${item._id}/public-images`
    ),
    privateDetails: item.privateDetails || {
      identifyingCharacteristics: '',
      ownershipInfo: '',
      supportingEvidence: '',
      exactLocationNote: '',
    },
    privateImages: serializeMediaMetadata(
      item.privateImages || [],
      `/api/items/${item._id}/private-images`
    ),
  };
};

const createItemReport = (type) => async (req, res, next) => {
  try {
    const publicImages = mapUploadedFiles(req.files?.publicImages);
    const privateImages = mapUploadedFiles(req.files?.privateImages);

    const { itemName, category, description, location, date } = req.body;
    const privateDetails = parsePrivateDetails(req.body);

    const item = await Item.create({
      userId: req.user._id,
      type,
      itemName,
      category,
      description,
      location,
      date,
      publicImages,
      privateImages,
      privateDetails,
      status: 'ACTIVE',
    });

    const populatedItem = await Item.findById(item._id)
      .select('+privateDetails +privateImages')
      .populate('userId', 'name profileImage.url');

    // Trigger automated match discovery and notify users of strong candidate matches
    try {
      await findMatchesForItem(item._id, { notify: true });
    } catch (matchErr) {
      console.warn(`Match discovery warning for item ${item._id}: ${matchErr.message}`);
    }

    return res.status(201).json({
      success: true,
      message: `${type === 'LOST' ? 'Lost' : 'Found'} item report created successfully`,
      item: serializeOwnerItem(populatedItem),
    });
  } catch (error) {
    return next(error);
  }
};

export const createLostItem = createItemReport('LOST');
export const createFoundItem = createItemReport('FOUND');

const buildItemFilterQuery = (queryParams) => {
  const filter = {};
  const { type, category, location, status, dateFrom, dateTo, q } = queryParams;

  if (type) filter.type = type;
  if (status) {
    filter.status = status;
  } else {
    filter.status = { $in: ['ACTIVE', 'CLAIM_PENDING'] };
  }

  if (category) {
    filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }

  if (location) {
    filter.location = new RegExp(escapeRegex(location.trim()), 'i');
  }

  if (dateFrom || dateTo) {
    filter.date = {};
    if (dateFrom) filter.date.$gte = new Date(dateFrom);
    if (dateTo) filter.date.$lte = new Date(dateTo);
  }

  if (q && q.trim()) {
    const tokens = q.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 1) {
      const keywordRegex = new RegExp(escapeRegex(tokens[0]), 'i');
      filter.$or = [
        { itemName: keywordRegex },
        { description: keywordRegex },
        { location: keywordRegex },
        { category: keywordRegex },
      ];
    } else if (tokens.length > 1) {
      filter.$and = tokens.map((token) => {
        const tokenRegex = new RegExp(escapeRegex(token), 'i');
        return {
          $or: [
            { itemName: tokenRegex },
            { description: tokenRegex },
            { location: tokenRegex },
            { category: tokenRegex },
          ],
        };
      });
    }
  }

  return filter;
};

const queryItemsWithPagination = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      console.error('GET /api/items attempted while MongoDB connection is not ready');
      return next(new ApiError(503, 'Database connection is currently unavailable'));
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const allowedSortFields = ['createdAt', 'date', 'itemName'];
    const sortBy = allowedSortFields.includes(req.query.sortBy)
      ? req.query.sortBy
      : 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const filter = buildItemFilterQuery(req.query);

    const [items, total] = await Promise.all([
      Item.find(filter)
        .populate('userId', 'name profileImage.url')
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit),
      Item.countDocuments(filter),
    ]);

    const safeItems = Array.isArray(items) ? items.map(serializePublicItem) : [];

    return res.status(200).json({
      success: true,
      items: safeItems,
      pagination: {
        total: total || 0,
        page,
        limit,
        totalPages: Math.ceil((total || 0) / limit) || 1,
      },
    });
  } catch (error) {
    console.error(`Error querying items (${req.originalUrl}): ${error.message}`);
    return next(error);
  }
};

export const getItems = queryItemsWithPagination;
export const searchItems = queryItemsWithPagination;

export const getMyReports = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const filter = { userId: req.user._id };
    if (req.query.type) filter.type = req.query.type;
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      Item.find(filter)
        .select('+privateDetails +privateImages')
        .populate('userId', 'name profileImage.url')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Item.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      items: items.map(serializeOwnerItem),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getItemById = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id)
      .select('+privateDetails +privateImages')
      .populate('userId', 'name profileImage.url');

    if (!item) {
      return next(new ApiError(404, 'Item report not found'));
    }

    const isOwner =
      req.user && item.userId && item.userId._id.toString() === req.user._id.toString();

    return res.status(200).json({
      success: true,
      item: isOwner ? serializeOwnerItem(item) : serializePublicItem(item),
    });
  } catch (error) {
    return next(error);
  }
};

export const getPublicItemImage = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select('+publicImages.data');
    if (!item) {
      return next(new ApiError(404, 'Item report not found'));
    }

    if (item.type === 'FOUND') {
      if (!req.user) {
        return next(
          new ApiError(401, 'Authentication required to access found item images')
        );
      }
      if (item.userId.toString() !== req.user._id.toString()) {
        return next(
          new ApiError(403, 'Found item images are hidden and restricted to the reporter')
        );
      }
      res.set('Cache-Control', 'private, no-store');
    }

    const image = item.publicImages.id(req.params.imageId);
    if (!image || !image.data) {
      return next(new ApiError(404, 'Public item image not found'));
    }

    res.set('Content-Type', image.contentType);
    return res.status(200).send(image.data);
  } catch (error) {
    return next(error);
  }
};

export const getPrivateItemImage = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select(
      '+privateImages +privateImages.data'
    );
    if (!item) {
      return next(new ApiError(404, 'Item report not found'));
    }

    // Strict ownership authorization before returning private identifying photographs
    if (item.userId.toString() !== req.user._id.toString()) {
      return next(
        new ApiError(403, 'You are not authorized to access private item images')
      );
    }

    const image = item.privateImages.id(req.params.imageId);
    if (!image || !image.data) {
      return next(new ApiError(404, 'Private item image not found'));
    }

    res.set('Cache-Control', 'private, no-store');
    res.set('Content-Type', image.contentType);
    return res.status(200).send(image.data);
  } catch (error) {
    return next(error);
  }
};

export const updateItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select(
      '+privateDetails +privateImages +publicImages.data +privateImages.data'
    );

    if (!item) {
      return next(new ApiError(404, 'Item report not found'));
    }

    if (item.userId.toString() !== req.user._id.toString()) {
      return next(new ApiError(403, 'You are not authorized to update this item report'));
    }

    if (['CLAIMED', 'RECOVERED'].includes(item.status) && req.body.status) {
      return next(
        new ApiError(400, `Cannot manually change status of an item in ${item.status} state`)
      );
    }

    const { itemName, category, description, location, date, status } = req.body;
    if (itemName !== undefined) item.itemName = itemName;
    if (category !== undefined) item.category = category;
    if (description !== undefined) item.description = description;
    if (location !== undefined) item.location = location;
    if (date !== undefined) item.date = date;
    if (status !== undefined) item.status = status;

    const incomingPrivate = parsePrivateDetails(req.body);
    const hasPrivateUpdates =
      req.body.privateDetails !== undefined ||
      req.body.identifyingCharacteristics !== undefined ||
      req.body.ownershipInfo !== undefined ||
      req.body.supportingEvidence !== undefined ||
      req.body.exactLocationNote !== undefined;

    if (hasPrivateUpdates) {
      item.privateDetails = {
        identifyingCharacteristics:
          incomingPrivate.identifyingCharacteristics ||
          item.privateDetails?.identifyingCharacteristics ||
          '',
        ownershipInfo:
          incomingPrivate.ownershipInfo || item.privateDetails?.ownershipInfo || '',
        supportingEvidence:
          incomingPrivate.supportingEvidence ||
          item.privateDetails?.supportingEvidence ||
          '',
        exactLocationNote:
          incomingPrivate.exactLocationNote ||
          item.privateDetails?.exactLocationNote ||
          '',
      };
    }

    const newPublicImages = mapUploadedFiles(req.files?.publicImages);
    const newPrivateImages = mapUploadedFiles(req.files?.privateImages);

    if (newPublicImages.length > 0) {
      item.publicImages.push(...newPublicImages);
    }
    if (newPrivateImages.length > 0) {
      item.privateImages.push(...newPrivateImages);
    }

    await item.save();

    const updated = await Item.findById(item._id)
      .select('+privateDetails +privateImages')
      .populate('userId', 'name profileImage.url');

    return res.status(200).json({
      success: true,
      message: 'Item report updated successfully',
      item: serializeOwnerItem(updated),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return next(new ApiError(404, 'Item report not found'));
    }

    if (item.userId.toString() !== req.user._id.toString()) {
      return next(new ApiError(403, 'You are not authorized to delete this item report'));
    }

    if (['CLAIMED', 'RECOVERED'].includes(item.status)) {
      return next(
        new ApiError(400, `Cannot delete an item report with status ${item.status}`)
      );
    }

    await item.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Item report deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};
