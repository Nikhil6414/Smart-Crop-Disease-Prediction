require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const session = require("express-session");
const bcrypt = require("bcrypt");
const axios = require("axios");
const multer = require("multer");
const path = require("path");
const { CohereClient } = require("cohere-ai");

const port = process.env.PORT || 3000;
const app = express();
const User = require("./models/User");

const CROP_CONFIDENCE_OK = 0.7;
const DISEASE_UNSAFE = 0.3;
const IS_PLANT_MIN = 0.5;

mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/technovate")
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB error:", err.message));

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || "defaultSecret",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 1000 * 60 * 60 * 24 }, // 24 hours
  })
);
const storage = multer.memoryStorage();
const upload = multer({ storage });

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static("public"));

app.get("/", (req, res) => res.render("index"));
app.get("/login", (req, res) =>
  res.render("login", {
    title: "Login - TechnovatE",
    heading: "Login",
    brand: "BitsBusteR",
  })
);
app.get("/about", (req, res) =>
  res.render("about", { title: "About Us - TechnovatE" })
);
app.get("/crop", (req, res) => res.render("crop"));
app.get("/croppage", (req, res) => res.render("croppage"));
app.get("/main", (req, res) => res.render("main"));
app.get("/signup", (req, res) => res.render("signup"));
app.get("/weather", (req, res) => res.render("weather"));
app.get("/chat", (req, res) =>
  res.render("chat", { analysis: req.session.cropAnalysis })
);

app.post("/signup", async (req, res) => {
  const { username, email, password } = req.body;
  try {
    const exists = await User.findOne({ email });
    if (exists) return res.send("User already exists. Please login.");

    const hash = await bcrypt.hash(password, 10);
    await new User({ username, email, password: hash }).save();
    res.redirect("/login");
  } catch (err) {
    console.error("Signup Error:", err);
    res.status(500).send("Error creating user: " + err.message);
  }
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({
      $or: [{ email: username }, { username }],
    });
    if (!user) return res.send("No account found. Please signup first");

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.send("Incorrect password. Try again");

    req.session.user = { id: user._id, username: user.username };
    res.redirect("/crop");
  } catch (err) {
    console.error("Login Error:", err);
    res.status(500).send("Login error");
  }
});

const cohere = new CohereClient({
  token: process.env.COHERE_API_KEY,
});

// Chat route with Cohere
app.post("/chat", async (req, res) => {
  const { message } = req.body;

  try {
    // Check if there's crop analysis in session
    const hasAnalysis = req.session.cropAnalysis;

    let preamble =
      "You are a helpful farming assistant. Answer in simple Hindi and English mixed.";

    // If there's analysis data, include it in the context
    if (hasAnalysis) {
      preamble += ` The user recently analyzed their ${req.session.cropAnalysis.cropName} crop and found: ${req.session.cropAnalysis.diseaseSummary}.`;
    }

    const response = await cohere.chat({
      model: "command-r-plus",
      message: message,
      preamble: preamble,
    });

    res.json({ reply: response.text });
  } catch (err) {
    console.error("Cohere API Error:", err);
    res.status(500).json({ error: "Failed to fetch response from Cohere" });
  }
});

// Route to get crop analysis data
app.get("/get-crop-analysis", (req, res) => {
  if (req.session.cropAnalysis) {
    res.json({
      success: true,
      analysis: req.session.cropAnalysis,
    });
  } else {
    res.json({
      success: false,
      message: "No crop analysis data found",
    });
  }
});

app.post("/analyze", upload.single("cropImage"), async (req, res) => {
  try {
    if (!req.file) {
      return res.render("result", {
        cropName: "Unknown",
        result: "No image uploaded",
        confidence: "Not available",
        riskLevel: "Not available",
        diseaseSummary: "No disease data",
        diseases: [],
      });
    }

    if (!process.env.KINDWISE_API_KEY) {
      console.error("KINDWISE_API_KEY missing in .env");
      return res.render("result", {
        cropName: "Unknown",
        result: "Server configuration error: missing API key",
        confidence: "Not available",
        riskLevel: "Not available",
        diseaseSummary: "No disease data",
        diseases: [],
      });
    }

    // Kindwise IDENTIFICATION (expects base64 images array)
    const kwResp = await axios.post(
      "https://crop.kindwise.com/api/v1/identification",
      { images: [req.file.buffer.toString("base64")] },
      {
        headers: {
          "Api-Key": process.env.KINDWISE_API_KEY,
          "Content-Type": "application/json",
        },
      }
    );

    const data = kwResp.data;
    console.log("Kindwise API response:", JSON.stringify(data, null, 2));

    // Pull bits we care about
    const isPlantProb = data?.result?.is_plant?.probability ?? null;
    const cropSuggestions = data?.result?.crop?.suggestions || [];
    const diseaseSuggestions = data?.result?.disease?.suggestions || [];

    // Prepare defaults
    let cropName = "Unknown crop";
    let cropConfidence = null;
    let isSafe = false;
    let riskLevel = "Unknown";
    let statusMessage = "Analysis complete";

    // 1) If it's probably not a plant, mark unsafe
    if (isPlantProb !== null && isPlantProb < IS_PLANT_MIN) {
      isSafe = false;
      riskLevel = "High";
      statusMessage = "Image likely not a plant";
    } else {
      // 2) Evaluate crop identity confidence
      const topCrop = cropSuggestions[0];
      if (!topCrop) {
        cropName = "Unknown crop";
        cropConfidence = null;
        isSafe = false;
        riskLevel = "High";
        statusMessage = "Uncertain crop (no suggestions)";
      } else {
        cropName = topCrop.name || "Unknown crop";
        cropConfidence =
          typeof topCrop.probability === "number" ? topCrop.probability : null;

        if (cropConfidence === null || cropConfidence < CROP_CONFIDENCE_OK) {
          // Low confidence → do not claim safe
          isSafe = false;
          riskLevel = "High";
          statusMessage = `Uncertain crop (low confidence: ${(
            (cropConfidence || 0) * 100
          ).toFixed(2)}%)`;
        } else {
          // Confidence is OK
          isSafe = true;
          riskLevel = "Low";
          statusMessage = "Safe for farming";
        }
      }
    }

    // Process ALL disease information regardless of thresholds
    let diseaseSummary = "No disease detected";
    const diseases = [];

    if (diseaseSuggestions.length > 0) {
      // Sort diseases by probability (highest first)
      diseaseSuggestions.sort((a, b) => b.probability - a.probability);

      // Format disease information
      diseaseSummary = diseaseSuggestions
        .map(
          (d) =>
            `${d.name || "Unknown disease"} (${(d.probability * 100).toFixed(
              1
            )}%)`
        )
        .join(", ");

      // Store all diseases for detailed display
      diseaseSuggestions.forEach((disease) => {
        diseases.push({
          name: disease.name || "Unknown disease",
          probability: disease.probability,
          scientific_name: disease.scientific_name || "Not available",
          details: disease.details || {},
        });
      });
    }

    // Store analysis in session for chatbot access
    req.session.cropAnalysis = {
      cropName,
      diseaseSummary,
      diseases: diseaseSuggestions,
      analyzedAt: new Date(),
    };

    res.render("result", {
      cropName,
      result: statusMessage,
      confidence:
        cropConfidence !== null
          ? `${(cropConfidence * 100).toFixed(2)}%`
          : "Not available",
      riskLevel,
      diseaseSummary,
      diseases,
    });
  } catch (err) {
    console.error(
      "Error calling Kindwise API:",
      err.response?.data || err.message
    );
    res.render("result", {
      cropName: "Unknown",
      result: "Error analyzing crop",
      confidence: "Not available",
      riskLevel: "Not available",
      diseaseSummary: "No disease data",
      diseases: [],
    });
  }
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
