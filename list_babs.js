const fs = require('fs');
const content = fs.readFileSync('questions.js', 'utf8');
const jsonStr = content.substring(content.indexOf('['), content.lastIndexOf(']') + 1);
const questions = JSON.parse(jsonStr);

const uniqueBabs = [...new Set(questions.map(q => q.bab))];
console.log("Unique Babs in database:");
uniqueBabs.forEach(b => console.log(b));
