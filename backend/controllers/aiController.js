const { classifyImage, verifyResolution, analyzeSentiment, checkOllamaHealth } = require('../services/ollamaService');
const { classifyText } = require('../services/classifierService');

exports.analyzeImage = async (req, res, next) => {
  try {
    let imageUrl = '';
    if (req.files && req.files.length > 0) {
      imageUrl = req.files[0].path || req.files[0].location || '';
      if (!imageUrl && req.files[0].filename) {
        imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.files[0].filename}`;
      }
    }

    const { description } = req.body;
    let result = null;
    let aiSource = 'none';

    // Try Ollama first
    const ollamaReady = await checkOllamaHealth();
    if (ollamaReady) {
      try {
        result = await classifyImage(imageUrl, description || '');
        aiSource = 'ollama-qwen2.5vl';
      } catch (err) {
        console.warn('[AI] Ollama classify failed, using keyword fallback:', err.message);
      }
    }

    // Fallback to keyword classifier
    if (!result || result.confidence < 0.3) {
      result = classifyText(description || '', null);
      aiSource = 'keyword-classifier';
    }

    console.log(`[AI] analyzeImage complete [source: ${aiSource}] — ${result.category}, severity: ${result.severity}`);

    res.json({ success: true, analysis: result });
  } catch (error) {
    next(error);
  }
};

exports.verifyFix = async (req, res, next) => {
  try {
    const { beforeImageUrl, afterImageUrl } = req.body;

    if (!beforeImageUrl || !afterImageUrl) {
      return res.status(400).json({
        success: false,
        message: 'Both before and after image URLs are required',
      });
    }

    const result = await verifyResolution(beforeImageUrl, afterImageUrl);
    res.json({ success: true, verification: result });
  } catch (error) {
    next(error);
  }
};

exports.analyzeText = async (req, res, next) => {
  try {
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Text is required',
      });
    }

    // Try Ollama sentiment first, fallback to keyword
    let result = null;
    const ollamaReady = await checkOllamaHealth();
    if (ollamaReady) {
      try {
        result = await analyzeSentiment(text);
      } catch (err) {
        console.warn('[AI] Ollama sentiment failed:', err.message);
      }
    }

    // If Gemini fails, use keyword classifier for basic analysis
    if (!result) {
      const classification = classifyText(text, null);
      result = {
        urgency: classification.urgencyLevel,
        sentiment: 'neutral',
        keywords: [],
        estimatedImpactedPeople: 100,
        category: classification.category,
      };
    }

    res.json({ success: true, analysis: result });
  } catch (error) {
    next(error);
  }
};