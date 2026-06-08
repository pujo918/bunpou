# Extract questions from the module HTML
$content = Get-Content "C:\Users\Pujo Lestariono\.gemini\antigravity-ide\scratch\jlpt-bunpou-module\index.html" -Raw -Encoding UTF8

# Find all mondai-card blocks
$pattern = '(?s)<div class="mondai-card">\s*<div class="mondai-header">(.*?)</div>\s*<div class="mondai-text">(.*?)</div>\s*<div class="mondai-furigana">(.*?)</div>\s*<div class="choices">(.*?)</div>\s*<div class="jawaban">(.*?)</div>\s*<div class="pembahasan">(.*?)</div>\s*</div>'

$matches = [regex]::Matches($content, $pattern)

Write-Host "Found $($matches.Count) questions"

foreach ($m in $matches) {
    $header = $m.Groups[1].Value.Trim()
    $text = $m.Groups[2].Value.Trim()
    $furigana = $m.Groups[3].Value.Trim()
    Write-Host "---"
    Write-Host "Header: $header"
    Write-Host "Text: $($text.Substring(0, [Math]::Min(80, $text.Length)))"
    Write-Host "Furigana: $($furigana.Substring(0, [Math]::Min(80, $furigana.Length)))"
}
