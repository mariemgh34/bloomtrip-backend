
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const travelStorySchema = new Schema({
    title: {
        type: String,
        required: true,
    },

    story: {
        type: String,
        required: true,
    },

    visitedLocation: {
        type: [String],
        default: [],
    },

    isFavourite: {
        type: Boolean,
        default: false,
    },

    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },

    createdOn: {
        type: Date,
        default: Date.now,
    },

    // Multiple images for each travel story
    imageUrls: {
        type: [String],
        required: true,
        validate: {
            validator: (images) =>
                images.length >= 1 && images.length <= 10,
            message: "You must upload between 1 and 10 images.",
        },
    },

    visitedDate: {
        type: Date,
        required: true,
    },
});

module.exports = mongoose.model("TravelStory", travelStorySchema);
