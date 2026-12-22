
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const upload = require("./multer");
const fs = require("fs");
const path = require("path");
const cloudinary = require("cloudinary").v2;

const { authenticateToken } = require("./utilities");
const User = require("./models/user.model");
const TravelStory = require("./models/travelStory.model");

const app = express();

app.use(express.json());
app.use(cors({ origin: "*" }));


// ==============================
// CLOUDINARY CONFIGURATION
// ==============================

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});


// Helper: Delete an image from Cloudinary
const deleteCloudinaryImage = async (imageUrl) => {
    if (!imageUrl || !imageUrl.includes("res.cloudinary.com")) {
        return;
    }

    const parts = imageUrl.split("/");
    const uploadIndex = parts.indexOf("upload");

    if (uploadIndex === -1) return;

    // Find the version number (example: v123456789)
    const versionIndex = parts.findIndex(
        (part, index) =>
            index > uploadIndex && /^v\d+$/.test(part)
    );

    const imageParts = versionIndex !== -1
        ? parts.slice(versionIndex + 1)
        : parts.slice(uploadIndex + 1);

    // Remove file extension
    const lastIndex = imageParts.length - 1;
    imageParts[lastIndex] = imageParts[lastIndex].replace(/\.[^/.]+$/, "");

    const publicId = imageParts.join("/");

    if (publicId) {
        await cloudinary.uploader.destroy(publicId);
    }
};


// ==============================
// CREATE ACCOUNT
// ==============================

app.post("/create-account", async (req, res) => {
    try {
        const { fullName, password } = req.body;
        const email = req.body.email?.trim().toLowerCase();

        if (!fullName || !email || !password) {
            return res.status(400).json({
                error: true,
                message: "All fields are required",
            });
        }

        const isUser = await User.findOne({ email });

        if (isUser) {
            return res.status(400).json({
                error: true,
                message: "Email already exists",
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await new User({
            fullName,
            email,
            password: hashedPassword,
        }).save();

        const accessToken = jwt.sign(
            { userId: user._id },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: "72h" }
        );

        return res.status(201).json({
            error: false,
            user: {
                fullName: user.fullName,
                email: user.email,
            },
            accessToken,
            message: "Account created successfully",
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// LOGIN
// ==============================

app.post("/login", async (req, res) => {
    try {
        const password = req.body.password;
        const email = req.body.email?.trim().toLowerCase();

        if (!email || !password) {
            return res.status(400).json({
                error: true,
                message: "Email and password are required",
            });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                error: true,
                message: "User not found",
            });
        }

        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return res.status(400).json({
                error: true,
                message: "Invalid password",
            });
        }

        const accessToken = jwt.sign(
            { userId: user._id },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: "72h" }
        );

        return res.status(200).json({
            error: false,
            user: {
                fullName: user.fullName,
                email: user.email,
            },
            accessToken,
            message: "Login successful",
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// GET USER
// ==============================

app.get("/get-user", authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                error: true,
                message: "User not found",
            });
        }

        return res.status(200).json({
            error: false,
            user,
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// ADD TRAVEL STORY
// ==============================

app.post("/add-travel-story", authenticateToken, async (req, res) => {
    try {
        const {
            title,
            story,
            visitedLocation,
            isFavourite,
            imageUrls,
            visitedDate,
        } = req.body;

        const { userId } = req.user;

        // Validate fields
        if (
            !title ||
            !story ||
            !visitedLocation ||
            !Array.isArray(imageUrls) ||
            imageUrls.length === 0 ||
            imageUrls.length > 10 ||
            !visitedDate
        ) {
            return res.status(400).json({
                error: true,
                message: "Please complete all fields and upload 1 to 10 images",
            });
        }

        // Validate date
        const convertedVisitedDate = new Date(visitedDate);

        if (isNaN(convertedVisitedDate.getTime())) {
            return res.status(400).json({
                error: true,
                message: "Invalid visited date",
            });
        }

        // Create story
        const travelStory = new TravelStory({
            title,
            story,
            visitedLocation,
            isFavourite: isFavourite || false,
            userId,
            imageUrls,
            visitedDate: convertedVisitedDate,
        });

        await travelStory.save();

        return res.status(201).json({
            error: false,
            story: travelStory,
            message: "Added successfully",
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// GET ALL TRAVEL STORIES
// ==============================

app.get("/get-all-travel-stories", authenticateToken, async (req, res) => {
    const { userId } = req.user;

    try {
        const travelStories = await TravelStory.find({ userId })
            .sort({ isFavourite: -1 });

        return res.status(200).json({
            error: false,
            stories: travelStories,
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            error: true,
            message: err.message,
        });
    }
});


// ==============================
// UPLOAD MULTIPLE IMAGES
// ==============================

app.post(
    "/image-upload",
    upload.array("images", 10),
    async (req, res) => {
        try {
            if (!req.files || req.files.length === 0) {
                return res.status(400).json({
                    error: true,
                    message: "Please upload at least one image",
                });
            }

            const uploadedImages = await Promise.all(
                req.files.map((file) => {
                    return new Promise((resolve, reject) => {
                        const uploadStream =
                            cloudinary.uploader.upload_stream(
                                { folder: "travel-stories" },
                                (error, result) => {
                                    if (error) {
                                        reject(error);
                                    } else {
                                        resolve(result.secure_url);
                                    }
                                }
                            );

                        uploadStream.end(file.buffer);
                    });
                })
            );

            return res.status(201).json({
                error: false,
                imageUrls: uploadedImages,
                message: "Images uploaded successfully",
            });

        } catch (err) {
            console.error(err);

            return res.status(500).json({
                error: true,
                message: "Image upload failed",
            });
        }
    }
);


// ==============================
// DELETE IMAGE
// ==============================

app.delete("/delete-image", async (req, res) => {
    const { imageUrl } = req.query;

    if (!imageUrl) {
        return res.status(400).json({
            error: true,
            message: "ImageUrl parameter is required",
        });
    }

    try {
        if (imageUrl.includes("res.cloudinary.com")) {
            await deleteCloudinaryImage(imageUrl);

            return res.status(200).json({
                error: false,
                message: "Image deleted successfully",
            });
        }

        const filename = path.basename(imageUrl);
        const filePath = path.join(__dirname, "uploads", filename);

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);

            return res.status(200).json({
                error: false,
                message: "Image deleted successfully",
            });
        }

        return res.status(404).json({
            error: true,
            message: "Image not found",
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// STATIC FILES
// ==============================

app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/assets", express.static(path.join(__dirname, "assets")));


// ==============================
// EDIT TRAVEL STORY
// ==============================

app.post("/edit-travel-story/:id", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const {
            title,
            story,
            visitedLocation,
            imageUrls,
            visitedDate,
        } = req.body;

        const { userId } = req.user;

        // Validate fields
        if (
            !title ||
            !story ||
            !visitedLocation ||
            !Array.isArray(imageUrls) ||
            imageUrls.length === 0 ||
            imageUrls.length > 10 ||
            !visitedDate
        ) {
            return res.status(400).json({
                error: true,
                message: "Please complete all fields and upload 1 to 10 images",
            });
        }

        // Validate date
        const convertedVisitedDate = new Date(visitedDate);

        if (isNaN(convertedVisitedDate.getTime())) {
            return res.status(400).json({
                error: true,
                message: "Invalid visited date",
            });
        }

        // Find story belonging to logged-in user
        const travelStory = await TravelStory.findOne({
            _id: id,
            userId,
        });

        if (!travelStory) {
            return res.status(404).json({
                error: true,
                message: "Travel story not found",
            });
        }

        // Update story
        travelStory.title = title;
        travelStory.story = story;
        travelStory.visitedLocation = visitedLocation;
        travelStory.imageUrls = imageUrls;
        travelStory.visitedDate = convertedVisitedDate;

        await travelStory.save();

        return res.status(200).json({
            error: false,
            story: travelStory,
            message: "Updated successfully",
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// DELETE TRAVEL STORY
// ==============================

app.delete("/delete-travel-story/:id", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.user;

        const travelStory = await TravelStory.findOne({
            _id: id,
            userId,
        });

        if (!travelStory) {
            return res.status(404).json({
                error: true,
                message: "Travel story not found",
            });
        }

        // Delete story from database
        await TravelStory.deleteOne({
            _id: id,
            userId,
        });

        // Delete all associated images
        const images = travelStory.imageUrls || [];

        for (const imageUrl of images) {
            try {
                if (imageUrl.includes("res.cloudinary.com")) {
                    await deleteCloudinaryImage(imageUrl);
                } else {
                    const filename = path.basename(imageUrl);
                    const filePath = path.join(
                        __dirname,
                        "uploads",
                        filename
                    );

                    if (fs.existsSync(filePath)) {
                        fs.unlinkSync(filePath);
                    }
                }
            } catch (imageError) {
                console.error("Image deletion error:", imageError);
            }
        }

        return res.status(200).json({
            error: false,
            message: "Travel story deleted successfully",
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// UPDATE FAVOURITE
// ==============================

app.put("/update-is-favourite/:id", authenticateToken, async (req, res) => {
    const { id } = req.params;
    const { isFavourite } = req.body;
    const { userId } = req.user;

    try {
        const travelStory = await TravelStory.findOne({
            _id: id,
            userId,
        });

        if (!travelStory) {
            return res.status(404).json({
                error: true,
                message: "Travel story not found",
            });
        }

        travelStory.isFavourite = isFavourite;

        await travelStory.save();

        return res.status(200).json({
            error: false,
            message: "Favourite status updated successfully",
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// SEARCH TRAVEL STORIES
// ==============================

app.get("/search-travel-stories", authenticateToken, async (req, res) => {
    const { userId } = req.user;
    const { query } = req.query;

    if (!query) {
        return res.status(400).json({
            error: true,
            message: "Query parameter is required",
        });
    }

    try {
        const searchResults = await TravelStory.find({
            userId,
            $or: [
                { title: { $regex: query, $options: "i" } },
                { story: { $regex: query, $options: "i" } },
                { visitedLocation: { $regex: query, $options: "i" } },
            ],
        }).sort({ isFavourite: -1 });

        return res.status(200).json({
            error: false,
            stories: searchResults,
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// FILTER TRAVEL STORIES BY DATE
// ==============================

app.get("/filter-travel-stories", authenticateToken, async (req, res) => {
    const { userId } = req.user;
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({
            error: true,
            message: "Start date and end date are required",
        });
    }

    try {
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (
            isNaN(start.getTime()) ||
            isNaN(end.getTime()) ||
            start > end
        ) {
            return res.status(400).json({
                error: true,
                message: "Invalid date range",
            });
        }

        // Include the entire end date
        end.setUTCHours(23, 59, 59, 999);

        const filterResults = await TravelStory.find({
            userId,
            visitedDate: {
                $gte: start,
                $lte: end,
            },
        }).sort({ isFavourite: -1 });

        return res.status(200).json({
            error: false,
            stories: filterResults,
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: true,
            message: "Server error",
        });
    }
});


// ==============================
// CONNECT TO MONGODB AND START SERVER
// ==============================

const PORT = process.env.PORT || 8000;

mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("Connected to MongoDB");

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error("Error connecting to MongoDB", err);
    });

module.exports = app;
