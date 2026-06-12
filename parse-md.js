const fs = require('fs');
const path = require('path');

const mdDir = path.join(__dirname, '2011-2022');
const outputFile = path.join(__dirname, 'js', 'data.js');

function parseMarkdown(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    
    const questions = [];
    let isMultiChoice = false;
    let i = 0;
    
    while (i < lines.length) {
        const line = lines[i].trim();
        
        if (line.includes('多项选择题') || line.includes('以下为多项选择题')) {
            isMultiChoice = true;
            i++;
            continue;
        }
        
        const questionMatch = line.match(/^(\d+)[、.．]\s*(.+)/);
        if (!questionMatch) {
            i++;
            continue;
        }
        
        const q = {
            id: parseInt(questionMatch[1]),
            type: isMultiChoice ? 'multi' : 'single',
            text: '',
            options: [],
            answer: '',
            explanation: ''
        };
        
        let textLines = [questionMatch[2]];
        i++;
        
        while (i < lines.length) {
            const nextLine = lines[i].trim();
            
            if (!nextLine) { i++; continue; }
            
            const ansMatch = nextLine.match(/答案[：:]\s*([A-E]+)/);
            if (ansMatch) {
                q.text = textLines.join(' ');
                q.answer = ansMatch[1];
                i++;
                while (i < lines.length) {
                    const expLine = lines[i].trim();
                    const expMatch = expLine.match(/解析[：:]\s*(.+)/);
                    if (expMatch) {
                        q.explanation = expMatch[1];
                        break;
                    }
                    if (expLine.match(/^(\d+)[、.．]/)) break;
                    if (expLine.includes('多项选择题')) break;
                    i++;
                }
                break;
            }
            
            const hasOptions = /^[A-E][、.．\s]/.test(nextLine);
            
            if (hasOptions) {
                q.text = textLines.join(' ');
                const parts = nextLine.split(/(?=[A-E][、.．\s])/);
                for (const part of parts) {
                    const m = part.match(/^([A-E])[、.．\s]+(.+)/);
                    if (m) q.options.push(m[2].trim());
                }
                i++;
                
                while (i < lines.length) {
                    const optLine = lines[i].trim();
                    if (!optLine) { i++; continue; }
                    const optAns = optLine.match(/答案[：:]\s*([A-E]+)/);
                    if (optAns) {
                        q.answer = optAns[1];
                        i++;
                        while (i < lines.length) {
                            const expLine = lines[i].trim();
                            const expMatch = expLine.match(/解析[：:]\s*(.+)/);
                            if (expMatch) {
                                q.explanation = expMatch[1];
                                break;
                            }
                            if (expLine.match(/^(\d+)[、.．]/)) break;
                            if (expLine.includes('多项选择题')) break;
                            i++;
                        }
                        break;
                    }
                    if (/^[A-E][、.．\s]/.test(optLine)) {
                        const parts2 = optLine.split(/(?=[A-E][、.．\s])/);
                        for (const part of parts2) {
                            const m2 = part.match(/^([A-E])[、.．\s]+(.+)/);
                            if (m2) q.options.push(m2[2].trim());
                        }
                    } else {
                        if (q.options.length > 0) {
                            q.options[q.options.length - 1] += ' ' + optLine;
                        }
                    }
                    i++;
                }
                break;
            }
            
            textLines.push(nextLine);
            i++;
        }
        
        questions.push(q);
    }
    
    return questions;
}

function main() {
    const allData = {
        years: [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
        answers: {},
        knowledgePoints: [
            '大地测量', '摄影测量', '遥感', '工程测量', '地籍测量',
            '地图制图', '地理信息系统', '测量仪器', '测量误差', '坐标系统'
        ],
        questions: {}
    };
    
    const files = fs.readdirSync(mdDir).filter(f => f.endsWith('.md'));
    
    files.forEach(file => {
        const yearMatch = file.match(/(\d{4})/);
        if (!yearMatch) return;
        
        const year = parseInt(yearMatch[1]);
        const filePath = path.join(mdDir, file);
        
        console.log(`解析 ${file}...`);
        const questions = parseMarkdown(filePath);
        console.log(`  找到 ${questions.length} 道题目`);
        
        allData.questions[year] = questions;
        
        const singleAnswers = [];
        const multiAnswers = [];
        
        questions.forEach(q => {
            if (q.type === 'single') {
                singleAnswers.push(q.answer);
            } else {
                multiAnswers.push(q.answer.split(''));
            }
        });
        
        allData.answers[year] = {
            single: singleAnswers,
            multi: multiAnswers
        };
    });
    
    const jsContent = `// 题目数据 - 自动生成自历年真题Markdown文件
// 生成时间: ${new Date().toISOString()}

const EXAM_DATA = ${JSON.stringify(allData, null, 2)};

// 导出数据
if (typeof module !== 'undefined' && module.exports) {
    module.exports = EXAM_DATA;
}
`;
    
    fs.writeFileSync(outputFile, jsContent, 'utf-8');
    console.log(`\n数据已保存到 ${outputFile}`);
    
    let totalQuestions = 0;
    let totalWithOptions = 0;
    let issues = 0;
    Object.entries(allData.questions).forEach(([year, qs]) => {
        totalQuestions += qs.length;
        qs.forEach(q => {
            if (q.options.length >= 4) totalWithOptions++;
            else issues++;
        });
    });
    console.log(`共解析 ${Object.keys(allData.questions).length} 个年份，${totalQuestions} 道题目`);
    console.log(`其中 ${totalWithOptions} 道题目有完整的4个选项`);
    console.log(`有 ${issues} 道题目选项不足4个`);
}

main();
