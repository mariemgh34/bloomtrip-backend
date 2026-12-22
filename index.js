require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const upload = require("./multer");
const fs = require("fs");
const path = require("path");
const { authenticateToken } = require("./utilities");
const User = require("./models/user.model");
const TravelStory = require("./models/travelStory.model");

const app = express();
app.use(express.json());
app.use(cors({ origin: "*" })); 


// create account 


app.post("/create-account", async (req, res) => {
    try {
        const { fullName, password } = req.body;
        const email = req.body.email?.trim().toLowerCase();

        if (!fullName || !email || !password) {
            return res.status(400).json({ error: true, message: "All fields are required" });
        }

        const isUser = await User.findOne({ email });
        if (isUser) {
            return res.status(400).json({ error: true, message: "Email already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await new User({ fullName, email, password: hashedPassword }).save();

        const accessToken = jwt.sign(
            { userId: user._id },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: "72h" }
        );

        return res.status(201).json({
            error: false,
            user: { fullName: user.fullName, email: user.email },
            accessToken,
            message: "Account created successfully",
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});



// login 

app.post("/login", async (req, res) => {
    try {
        const password = req.body.password;
        const email = req.body.email?.trim().toLowerCase();

        if (!email || !password) {
            return res.status(400).json({ error: true, message: "Email and password are required" });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ error: true, message: "User not found" });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(400).json({ error: true, message: "Invalid password" });
        }

        const accessToken = jwt.sign(
            { userId: user._id },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: "72h" }
        );

        return res.status(200).json({
            error: false,
            user: { fullName: user.fullName, email: user.email },
            accessToken,
            message: "Login successful",
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});
app.get("/get-user", authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId).select("-password");
        if (!user) {
            return res.status(404).json({ error: true, message: "User not found" });
        }
        return res.status(200).json({ error: false, user });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});


// Add travel story


app.post("/add-travel-story", authenticateToken, async (req, res) => {
    try {
        const { title, story, visitedLocation, isFavourite, imageUrl, visitedDate } = req.body;
        const { userId } = req.user;

        // 1. validate
        if (!title || !story || !visitedLocation || !imageUrl || !visitedDate) {
            return res.status(400).json({ error: true, message: "All fields are required" });
        }

        // 2. create the story
        const travelStory = new TravelStory({
            title,
            story,
            visitedLocation,
            isFavourite,
            userId,
            imageUrl,
            visitedDate: new Date(visitedDate),
        });

        // 3. save it
        await travelStory.save();

        // 4. reply
        return res.status(201).json({
            error: false,
            story: travelStory,
            message: "Added successfully",
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});


// Get All Travel Stories


app.get("/get-all-travel-stories", authenticateToken, async (req, res) => {
    const {userId} = req.user;
    try {
        const travelStories = await TravelStory.find({ userId }).sort({ isFavourite: -1 });

        return res.status(200).json({ error: false, stories: travelStories });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: err.message });
    }



});

// Route to handle image upload


const cloudinary = require("cloudinary").v2;

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

app.post("/image-upload", upload.single("image"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: true, message: "No image uploaded :(" });
        }

        // Upload buffer from memory to Cloudinary
        const result = await new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                { folder: "travel-stories" },
                (error, result) => {
                    if (error) reject(error);
                    else resolve(result);
                }
            );
            uploadStream.end(req.file.buffer); // Key: use buffer, not filename
        });

        res.status(201).json({ imageUrl: result.secure_url });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});
// app.post("/image-upload", upload.single("image"), async (req, res) => {
//     try {
//         if(!req.file){
//             return res.status(400).json({error: true, message:"No image uploaded :("})

//         }
//         const imageUrl= process.env.FRONT_URL + req.file.filename;
//         res.status(201).json({imageUrl});
//     }
//     catch (err) {
//         console.error(err);
//         return res.status(500).json({ error: true, message: "Server error" });
//     }

// });

// Delete an image from uploads folder

app.delete("/delete-image", async (req, res) => {
    const { imageUrl } = req.query;

    if (!imageUrl) {
        return res.status(400).json({ error: true, message: "ImageUrl parameter is required" });
    }
    try {
        //Extract the filename from the imageUrl
        const filename =  path.basename(imageUrl);
        //Define the file path
        const filePath = path.join(__dirname, "uploads", filename);
        //Check if the file exists
        if (fs.existsSync(filePath)) {
            //Delete the file from the uploads folder
            fs.unlinkSync(filePath);
            res.status(200).json({ error: false, message: "Image deleted successfully" }); 
        } else {
            res.status(200).json({error: true, message: "Image not found in uploads folder"});
        }
    }
    catch(error){
        res.status(500).json({error: true, message: "Server error"});
    }
});

// Serve static files from the uploads and assets directory

app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/assets", express.static(path.join(__dirname, "assets")));


// Edit Travel Story
app.post("/edit-travel-story/:id", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { title, story, visitedLocation, imageUrl, visitedDate } = req.body;
        const { userId } = req.user;

        // Validate required fields
        if (!title || !story || !visitedLocation || !imageUrl || !visitedDate) {
            return res.status(400).json({ error: true, message: "All fields are required !" });
        }

        // Convert visitedDate to Date object
        const convertedVisitedDate = new Date(parseInt(visitedDate));

        // Find the story (it must belong to the logged-in user)
        const travelStory = await TravelStory.findOne({ _id: id, userId });
        if (!travelStory) {
            return res.status(404).json({ error: true, message: "Travel story not found" });
        }

        const placeholderIMgUrl ='http://localhost:8000/assets/bloomTrip.png';

        // Update the fields
        travelStory.title = title;
        travelStory.story = story;
        travelStory.visitedLocation = visitedLocation;
        travelStory.imageUrl = imageUrl || placeholderIMgUrl;
        travelStory.visitedDate = convertedVisitedDate;

        await travelStory.save();

        return res.status(200).json({
            error: false,
            story: travelStory,
            message: "Updated successfully",
        });
        
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});





// Delete Travel Story
app.delete("/delete-travel-story/:id", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.user;

        // Find the story (it must belong to the logged-in user)
        const travelStory = await TravelStory.findOne({ _id: id, userId });
        if (!travelStory) {
            return res.status(404).json({ error: true, message: "Travel story not found" });
        }

        // Delete travel story from database
        await TravelStory.deleteOne({ _id: id, userId });

        // Extract the filename from the imageUrl
        const filename = path.basename(travelStory.imageUrl);

        // Define the file path
        const filePath = path.join(__dirname, "uploads", filename);

        // Delete the image file from the uploads folder if it exists
        fs.unlink(filePath, (err) => {
            if (err) {
                // Not critical: the story is already deleted
                console.error("Error deleting image file:", err);
            }
        });

        return res.status(200).json({ error: false, message: "Travel story deleted successfully" });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});

//Update isFavourite
app.put("/update-is-favourite/:id", authenticateToken, async (req, res) => {
    const {id} = req.params;
    const {isFavourite} = req.body;
    const {userId} = req.user;

    try{
        const travelStory = await TravelStory.findOne({_id:id, userId : userId});
        if (!travelStory) {
            return res.status(404).json({ error: true, message: "Travel story not found" });
        }
        travelStory.isFavourite = isFavourite;
        await travelStory.save();
        return res.status(200).json({ error: false, message: "Favourite status updated successfully" });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});

//Search travel stories
app.get("/search-travel-stories", authenticateToken, async (req, res) => {
    const { userId } = req.user;
    const { query } = req.query;
    if (!query) {
        return res.status(400).json({ error: true, message: "Query parameter is required" });
    }
    

    try {
        
        const searchResults = await TravelStory.find({
            userId,
            $or: [
                { title: { $regex: query, $options: "i" } },
                { story: { $regex: query, $options: "i" } },
                { visitedLocation: { $regex: query, $options: "i" } }
            ],

        }).sort({ isFavourite: -1 });

        


        return res.status(200).json({ error: false, stories: searchResults });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});


//Filter Travel Stories by date range
app.get("/filter-travel-stories", authenticateToken, async (req, res) => {
    const { userId } = req.user;
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ error: true, message: "Start date and end date are required" });
    }

    try {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const filterResults = await TravelStory.find({
            userId: userId,
            visitedDate: {
                $gte: start,
                $lte: end
            }
        }).sort({ isFavourite: -1 });   
            

        return res.status(200).json({ error: false, stories: filterResults });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: true, message: "Server error" });
    }
});

const PORT = process.env.PORT || 8000;

mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("Connected to MongoDB");
        app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    })
    .catch((err) => console.error("Error connecting to MongoDB", err));
app.listen(8000);
module.exports = app;