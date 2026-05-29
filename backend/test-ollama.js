/**
 * Quick smoke-test for ollamaService.js
 * Run: node test-ollama.js
 */

require('dotenv').config();
const { classifyImage, analyzeSentiment, checkOllamaHealth } = require('./services/ollamaService');

async function main() {
  console.log('=== CIVFIX Ollama Service Test ===\n');

  // 1. Health check
  console.log('1. Checking Ollama health...');
  const healthy = await checkOllamaHealth();
  console.log(`   Ollama ready: ${healthy ? '✅ YES' : '❌ NO — make sure ollama serve is running'}\n`);

  if (!healthy) {
    console.log('Cannot continue tests — Ollama is not reachable.');
    process.exit(1);
  }

  // 2. Text-only classification (no image)
  console.log('2. Classifying complaint (text only)...');
  const classifyResult = await classifyImage(
    null,
    'There is a huge pothole on the main road near the market. It is causing accidents and traffic jams every day.'
  );
  console.log('   Result:', JSON.stringify(classifyResult, null, 2));

  // 3. Sentiment analysis
  console.log('\n3. Analyzing sentiment...');
  const sentimentResult = await analyzeSentiment(
    'The garbage has not been collected for 10 days! The smell is unbearable and there are rats everywhere. Please do something urgently!'
  );
  console.log('   Result:', JSON.stringify(sentimentResult, null, 2));

  console.log('\n=== All tests complete ===');
}

main().catch(console.error);
