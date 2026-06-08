const fs = require('fs');
const path = require('path');

const htmlPath = path.join(__dirname, '../jlpt-bunpou-module/index.html');
const outputPath = path.join(__dirname, 'questions.js');

if (!fs.existsSync(htmlPath)) {
  console.error("HTML file not found at", htmlPath);
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');

// Regex definitions
const chapterRegex = /<!-- ===== BAB (\d+): (.*?) ===== -->([\s\S]*?)(?=<!-- ===== BAB \d+:|<!-- ===== CHEAT SHEET ===== -->)/g;
const mondaiCardRegex = /<div class="mondai-card">([\s\S]*?)<\/div>\s*<\/div>/g;

const questions = [];
let match;

// We'll parse the file using a more structured approach since some chapters might end differently.
// Let's divide by chapter-page class.
const chapters = html.split('<div class="page chapter-page">');
// The first index is cover page and TOC.
for (let i = 1; i < chapters.length; i++) {
  const chapterHtml = chapters[i];
  
  // Extract Bab info
  const numMatch = chapterHtml.match(/<div class="chapter-number">(.*?)<\/div>/);
  const jpMatch = chapterHtml.match(/<div class="chapter-jp">(.*?)<\/div>/);
  const idMatch = chapterHtml.match(/<div class="chapter-id">(.*?)<\/div>/);
  
  const babNumber = numMatch ? numMatch[1].trim() : `BAB ${i}`;
  const babJp = jpMatch ? jpMatch[1].trim() : '';
  const babId = idMatch ? idMatch[1].trim() : '';
  const babName = `${babNumber} — ${babJp} (${babId})`;
  
  // Find all mondai-cards in this chapter
  // Because mondai-cards have nested divs (like ul/li in pembahasan), we need to match them carefully.
  // We can find where <div class="mondai-card"> starts, and then match balanced divs or find up to the next mondai-card or next section.
  const mondaiCards = [];
  let cardStart = -1;
  while ((cardStart = chapterHtml.indexOf('<div class="mondai-card">', cardStart + 1)) !== -1) {
    // Find the matching closing structure.
    // A mondai-card ends when the next mondai-card starts, or when a new section starts, or at the end of the chapterHtml.
    let cardEnd = chapterHtml.indexOf('<div class="mondai-card">', cardStart + 1);
    if (cardEnd === -1) {
      cardEnd = chapterHtml.indexOf('<div class="chapter-summary">', cardStart + 1);
    }
    if (cardEnd === -1) {
      cardEnd = chapterHtml.indexOf('<div class="section">', cardStart + 1);
      // Wait, let's find the closing </div> of the section or similar.
      // Actually, we can just grab the content up to the next landmark or the end.
      cardEnd = chapterHtml.length;
    }
    
    // Let's take the slice and find the exact closing tag of <div class="mondai-card">
    // Since it contains nested divs (header, text, choices, jawaban, pembahasan), we can count div tags to be precise.
    const slice = chapterHtml.substring(cardStart);
    let divCount = 0;
    let index = 0;
    const divRegex = /<\/?div[^>]*>/g;
    let divMatch;
    let exactEnd = -1;
    
    while ((divMatch = divRegex.exec(slice)) !== null) {
      if (divMatch[0].startsWith('</div')) {
        divCount--;
      } else {
        divCount++;
      }
      if (divCount === 0) {
        exactEnd = cardStart + divMatch.index + divMatch[0].length;
        break;
      }
    }
    
    if (exactEnd !== -1) {
      mondaiCards.push(chapterHtml.substring(cardStart, exactEnd));
    } else {
      // Fallback
      mondaiCards.push(chapterHtml.substring(cardStart, cardEnd));
    }
  }
  
  mondaiCards.forEach(card => {
    // Header (Soal No.)
    const headerMatch = card.match(/<div class="mondai-header">(.*?)<\/div>/);
    const header = headerMatch ? headerMatch[1].replace(/📝\s*/, '').trim() : 'Soal';
    
    // Text and Translation
    const textMatch = card.match(/<div class="mondai-text">([\s\S]*?)<\/div>/);
    let questionText = '';
    let translationText = '';
    if (textMatch) {
      let rawText = textMatch[1].trim();
      const smallMatch = rawText.match(/<small>Terjemahan:\s*([\s\S]*?)<\/small>/);
      translationText = smallMatch ? smallMatch[1].trim() : '';
      // Remove the small tag to get the clean question text
      questionText = rawText.replace(/<small>[\s\S]*?<\/small>/, '').replace(/<br\s*\/?>/g, '').trim();
    }
    
    // Furigana
    const furiganaMatch = card.match(/<div class="mondai-furigana">([\s\S]*?)<\/div>/);
    const furigana = furiganaMatch ? furiganaMatch[1].trim() : '';
    
    // Choices
    const choicesBlockMatch = card.match(/<div class="choices">([\s\S]*?)<\/div>/);
    const choices = [];
    if (choicesBlockMatch) {
      const choicesBlock = choicesBlockMatch[1];
      const choiceRegex = /<span class="choice\s+(correct|wrong)">([\s\S]*?)<\/span>/g;
      let choiceMatch;
      while ((choiceMatch = choiceRegex.exec(choicesBlock)) !== null) {
        const type = choiceMatch[1];
        let text = choiceMatch[2].replace(/✓/g, '').trim();
        // Clean number prefixes like "1) ", "2) ", etc.
        const cleanText = text.replace(/^\d+[\)\.]\s*/, '').trim();
        choices.push({
          rawText: text,
          text: cleanText,
          isCorrect: type === 'correct'
        });
      }
    }
    
    // Jawaban
    const jawabanMatch = card.match(/<div class="jawaban">🎯 Jawaban:\s*<strong>(.*?)<\/strong><\/div>/);
    const answer = jawabanMatch ? jawabanMatch[1].replace(/^\d+[\)\.]\s*/, '').replace(/✓/g, '').trim() : '';
    
    // Pembahasan
    const pembahasanMatch = card.match(/<div class="pembahasan">([\s\S]*?)<\/div>/);
    const explanation = pembahasanMatch ? pembahasanMatch[1].trim() : '';
    
    questions.push({
      id: questions.length + 1,
      header,
      bab: babName,
      question: questionText,
      translation: translationText,
      furigana,
      choices,
      answer,
      explanation
    });
  });
}

// Write questions to a questions.js file
const outputContent = `// JLPT Bunpou Questions Database
// Generated from index.html automatically

const questions = ${JSON.stringify(questions, null, 2)};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = questions;
} else {
  window.questions = questions;
}
`;

fs.writeFileSync(outputPath, outputContent, 'utf8');
console.log(`Successfully extracted ${questions.length} questions to ${outputPath}`);
