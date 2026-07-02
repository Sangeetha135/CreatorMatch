const Message = require('../models/Message');
const User = require('../models/User');
const Campaign = require('../models/Campaign');
const asyncHandler = require('express-async-handler');
const multer = require('multer');
const path = require('path');

// @desc    Get conversations for a user
// @route   GET /api/messages/conversations
// @access  Private
const getConversations = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const messages = await Message.find({
        $or: [{ sender: userId }, { receiver: userId }]
    })
    .sort('-createdAt')
    .populate('sender', 'name email profilePictureUrl role')
    .populate('receiver', 'name email profilePictureUrl role')
    .populate('campaignId', 'title');

    const conversations = messages.reduce((acc, message) => {
        const camp = message.campaignId;
        const campId = camp && camp._id ? camp._id : null;
        const isSupport = message.isAdminSupport || !campId;

        const otherUser = message.sender._id.toString() === userId.toString()
            ? message.receiver
            : message.sender;

        const conversationKey = isSupport
            ? `${otherUser._id}-admin-support`
            : `${otherUser._id}-${campId}`;

        if (!acc[conversationKey]) {
            acc[conversationKey] = {
                _id: conversationKey,
                otherUser,
                campaignId: isSupport ? null : campId,
                campaignTitle: isSupport
                    ? 'Admin Support'
                    : (typeof camp === 'object' && camp && camp.title ? camp.title : ''),
                isAdminSupport: isSupport,
                messages: [],
                lastMessage: null,
                unreadCount: 0,
                isActive: true,
            };
        }

        acc[conversationKey].messages.push(message);

        if (!message.read && message.receiver._id.toString() === userId.toString()) {
            acc[conversationKey].unreadCount++;
        }

        if (!acc[conversationKey].lastMessage ||
            message.createdAt > acc[conversationKey].lastMessage.createdAt) {
            acc[conversationKey].lastMessage = message;
        }

        return acc;
    }, {});

    res.json(Object.values(conversations));
});

// @desc    Get messages for a specific conversation
// @route   GET /api/messages/:campaignId/:userId
// @access  Private
const getMessages = asyncHandler(async (req, res) => {
    const { campaignId, userId } = req.params;
    const currentUserId = req.user._id;
    const isSupport = campaignId === 'admin-support';

    const baseFilter = isSupport
        ? { $or: [{ campaignId: null }, { isAdminSupport: true }] }
        : { campaignId };

    const messages = await Message.find({
        ...baseFilter,
        $or: [
            { sender: currentUserId, receiver: userId },
            { sender: userId, receiver: currentUserId }
        ]
    })
    .sort('createdAt')
    .populate('sender', 'name email profilePictureUrl role')
    .populate('receiver', 'name email profilePictureUrl role');

    await Message.updateMany(
        {
            ...(isSupport ? { $or: [{ campaignId: null }, { isAdminSupport: true }] } : { campaignId }),
            sender: userId,
            receiver: currentUserId,
            read: false
        },
        { read: true }
    );

    res.json(messages);
});

// @desc    Send a new message
// @route   POST /api/messages
// @access  Private
const sendMessage = asyncHandler(async (req, res) => {
    const { content, receiverId, campaignId } = req.body;
    const senderId = req.user._id;
    const isSupport = !campaignId || campaignId === 'admin-support';

    let messageData = {
        sender: senderId,
        receiver: receiverId,
        campaignId: isSupport ? null : campaignId,
        isAdminSupport: isSupport,
        content
    };

    if (req.file) {
        messageData.fileUrl = `/uploads/messages/${req.file.filename}`;
        messageData.fileName = req.file.originalname;
        messageData.fileType = req.file.mimetype;
    }

    const message = await Message.create(messageData);

    const populatedMessage = await Message.findById(message._id)
        .populate('sender', 'name email profilePictureUrl role')
        .populate('receiver', 'name email profilePictureUrl role');

    // Emit socket event to receiver
    const io = req.app.get('io');
    if (io) {
        io.to(receiverId.toString()).emit('newMessage', populatedMessage);
    }

    res.status(201).json(populatedMessage);
});

// @desc    Get unread message counts
// @route   GET /api/messages/unread-counts
// @access  Private
const getUnreadCounts = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const messages = await Message.find({
        receiver: userId,
        read: false
    })
    .select('campaignId sender isAdminSupport');

    const unreadCounts = messages.reduce((acc, message) => {
        const key = message.isAdminSupport || !message.campaignId
            ? `${message.sender}-admin-support`
            : `${message.sender}-${message.campaignId}`;
        acc[key] = (acc[key] || 0) + 1;
        return acc;
    }, {});

    res.json(unreadCounts);
});

// @desc    Mark messages as read
// @route   POST /api/messages/mark-read
// @access  Private
const markMessagesRead = asyncHandler(async (req, res) => {
    const { otherUserId, campaignId } = req.body;
    const currentUserId = req.user._id;
    const isSupport = !campaignId || campaignId === 'admin-support';

    await Message.updateMany(
        {
            ...(isSupport
                ? { $or: [{ campaignId: null }, { isAdminSupport: true }] }
                : { campaignId }),
            sender: otherUserId,
            receiver: currentUserId,
            read: false,
        },
        { read: true }
    );

    res.json({ message: 'Messages marked as read' });
});

// @desc    Search users for admin to start a conversation
// @route   GET /api/messages/search-users
// @access  Private (admin only)
const searchUsersForAdmin = asyncHandler(async (req, res) => {
    const { q } = req.query;
    if (!q || q.trim().length < 2) return res.json([]);

    const users = await User.find({
        $or: [
            { name: { $regex: q.trim(), $options: 'i' } },
            { email: { $regex: q.trim(), $options: 'i' } },
        ],
        role: { $ne: 'admin' },
    })
    .select('name email profilePictureUrl role')
    .limit(10)
    .lean();

    res.json(users);
});

module.exports = {
    getConversations,
    getMessages,
    sendMessage,
    getUnreadCounts,
    markMessagesRead,
    searchUsersForAdmin,
}; 