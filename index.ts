import { generateText } from "ai";
// Import the google module from the ai-sdk package
import { google } from "@ai-sdk/google";   

// Specify the model to use for generating text and a prompt
const { text } = await generateText({
  model: google("gemini-3.5-flash-lite"),   
  prompt: "What is an AI agent?", 
});

console.log(text);