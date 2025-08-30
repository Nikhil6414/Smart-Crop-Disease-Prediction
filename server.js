require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const session = require("express-session");
const bcrypt = require("bcrypt");
const axios = require("axios");
const multer = require("multer");
const path = require("path");

const port = process.env.PORT || 3000;
const app = express();
const User = require("./models/User");

const CROP_CONFIDENCE_OK = 0.7;
const DISEASE_UNSAFE = 0.7;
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
    brand: "TechnovatE",
  })
);
app.get("/about", (req, res) =>
  res.render("about", { title: "About Us - TechnovatE" })
);
app.get("/crop", (req, res) => res.render("crop"));
app.get("/croppage", (req, res) => res.render("croppage"));
app.get("/main", (req, res) => res.render("main"));
app.get("/signup", (req, res) => res.render("signup"));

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

app.post("/analyze", upload.single("cropImage"), async (req, res) => {
  try {
    if (!req.file) {
      return res.render("result", {
        cropName: "Unknown",
        result: "No image uploaded",
        confidence: "Not available",
        riskLevel: "Not available",
        diseaseSummary: "No disease data",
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
    let isSafe = false; // default to NOT safe until proven safe
    let riskLevel = "Unknown";
    let statusMessage = "Analysis complete";
    let diseaseSummary = "No disease detected";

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
          // 3) Confidence is OK; now check diseases
          const highRiskDiseases = diseaseSuggestions
            .filter(
              (d) =>
                typeof d.probability === "number" &&
                d.probability >= DISEASE_UNSAFE
            )
            .map(
              (d) =>
                `${d.name || "Unknown disease"} (${(
                  d.probability * 100
                ).toFixed(1)}%)`
            );

          if (highRiskDiseases.length > 0) {
            isSafe = false;
            riskLevel = "High";
            statusMessage = "Not safe for farming (disease detected)";
            diseaseSummary = highRiskDiseases.join(", ");
          } else {
            isSafe = true;
            riskLevel = "Low";
            statusMessage = "Safe for farming";
            // If there ARE diseases but < threshold, list top few for info
            if (diseaseSuggestions.length > 0) {
              const topFew = diseaseSuggestions
                .slice(0, 3)
                .map(
                  (d) =>
                    `${d.name || "Unknown disease"} (${(
                      d.probability * 100
                    ).toFixed(1)}%)`
                );
              diseaseSummary = topFew.join(", ");
            }
          }
        }
      }
    }

    res.render("result", {
      cropName,
      result: statusMessage,
      confidence:
        cropConfidence !== null
          ? `${(cropConfidence * 100).toFixed(2)}%`
          : "Not available",
      riskLevel,
      diseaseSummary,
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
    });
  }
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
