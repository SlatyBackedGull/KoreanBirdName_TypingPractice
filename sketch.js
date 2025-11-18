let words = [];
let pool = [];
let spawnTimer = 0;
let spawnInterval = 120; // frames
let score = 0;
let lives = 1;
let level = 1;
let selected = null;
let gameOver = false;
let difficulty = 1;
let hiddenInput;
let isComposing = false;
let skipNextCompositionEnd = false;
// display font scale (halved per user request)
const FONT_SCALE = 1.5;
// typing buffer (committed and composing)
let currentAttempt = '';
let currentComposing = '';
// current typing target word (closest match to buffer)
let typingTarget = null;
// toggle this to true to get grapheme debug logs in the browser console
const DEBUG_GRAPHEME = false;
// game state: 'title', 'about', 'playing'
let gameState = 'title';

// Prevent identical word repeats: block same word for this many milliseconds after spawning
const RECENT_BLOCK_MS = 60 * 1000; // 1 minute
let lastSpawnMillis = {}; // map word->last spawn time (millis)
// Level-up display tracking
let levelUpUntil = 0;
const LEVEL_UP_DISPLAY_MS = 900;
// one-time boost flag so we can temporarily test higher 7+ probability
let oneTimeBoost7 = true;
// Test options
let TEST_START_LEVEL = null; // disabled: start at level 1

function getMinScoreForLevel(targetLvl) {
  if (!targetLvl || targetLvl <= 1) return 0;
  const thresholds = [];
  for (let s = 100; s <= 1000; s += 100) thresholds.push(s);
  thresholds.push(1500, 2000);
  let next = 2500;
  while (thresholds.length < 49) { thresholds.push(next); next += 500; }
  const idx = targetLvl - 2;
  if (idx < 0) return 0;
  if (idx >= thresholds.length) return thresholds[thresholds.length - 1];
  return thresholds[idx];
}

// remove last user-perceived grapheme (works for Hangul clusters and emoji)
function removeLastGrapheme(str) {
  if (!str) return '';
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      const parts = Array.from(seg.segment(str), s => s.segment);
      if (DEBUG_GRAPHEME) console.log('removeLastGrapheme: parts=', parts);
      parts.pop();
      const out = parts.join('');
      if (DEBUG_GRAPHEME) console.log('removeLastGrapheme ->', out);
      return out;
    }
  } catch (e) {}
  const arr = Array.from(str);
  if (DEBUG_GRAPHEME) console.log('removeLastGrapheme(fallback): parts=', arr);
  arr.pop();
  const out2 = arr.join('');
  if (DEBUG_GRAPHEME) console.log('removeLastGrapheme(fallback) ->', out2);
  return out2;
}

function preload() {
  // word pool (English list). You can replace or expand this with Korean words if desired.
  pool = ['들꿩','멧닭','메추라기','꿩','흑기러기','흰얼굴기러기','캐나다기러기','캐나다기러기','꼬마캐나다기러기','긴목캐나다기러기','붉은가슴기러기','줄기러기','흰머리기러기','흰기러기','회색기러기','개리','큰기러기','큰기러기','큰부리큰기러기','쇠기러기','흰이마기러기','혹고니','고니','큰고니','혹부리오리','황오리','원앙사촌','원앙','흰얼굴아기오리','가창오리','발구지','넓적부리','알락오리','청머리오리','홍머리오리','아메리카홍머리오리','흰뺨검둥오리','청둥오리','미국오리','고방오리','쇠오리','미국쇠오리','붉은부리흰죽지','큰흰죽지','미국흰죽지','흰죽지','붉은가슴흰죽지','적갈색흰죽지','북미댕기흰죽지','댕기흰죽지','검은머리흰죽지','쇠검은머리흰죽지','호사북방오리','흰줄박이오리','흰이마검둥오리','검둥오리사촌','검둥오리','바다꿩','꼬마오리','흰뺨오리','북방흰뺨오리','흰비오리','비오리','바다비오리','호사비오리','쏙독새','작은칼새','바늘꼬리칼새','흰배칼새','검은등칼새','칼새','쇠칼새','느시','작은뻐꾸기사촌','밤색날개뻐꾸기','검은뻐꾸기','우는뻐꾸기','검은두견이','큰매사촌','매사촌','두견이','검은등뻐꾸기','벙어리뻐꾸기','뻐꾸기','사막꿩','집비둘기','양비둘기','분홍가슴비둘기','흑비둘기','멧비둘기','염주비둘기','홍비둘기','목점박이비둘기','녹색비둘기','회색가슴뜸부기','흰눈썹뜸부기','쇠물닭','물닭','알락뜸부기','쇠뜸부기사촌','한국뜸부기','쇠뜸부기','뜸부기','흰배뜸부기','시베리아흰두루미','캐나다두루미','재두루미','쇠재두루미','두루미','검은목두루미','흑두루미','논병아리','큰논병아리','뿔논병아리','귀뿔논병아리','검은목논병아리','큰홍학','세가락메추라기','검은머리물떼새','장다리물떼새','뒷부리장다리물떼새','댕기물떼새','민댕기물떼새','검은가슴물떼새','개꿩','흰죽지꼬마물떼새','흰목물떼새','꼬마물떼새','흰물떼새','왕눈물떼새','왕눈물떼새','검은이마왕눈물떼새','큰왕눈물떼새','큰물떼새','흰눈썹물떼새','호사도요','물꿩','중부리도요','쇠부리도요','알락꼬리마도요','마도요','큰뒷부리도요','흑꼬리도요','꼬까도요','붉은어깨도요','붉은가슴도요','목도리도요','송곳부리도요','메추라기도요','붉은갯도요','흰꼬리좀도요','종달도요','넓적부리도요','좀도요','세가락도요','민물도요','작은도요','누른도요','아메리카메추라기도요','큰부리도요','긴부리도요','멧도요','꼬마도요','청도요','큰꺅도요','바늘꼬리도요','꺅도요사촌','꺅도요','뒷부리도요','큰지느러미발도요','지느러미발도요','붉은배지느러미발도요','깝작도요','삑삑도요','노랑발도요','붉은발도요','쇠청다리도요','알락도요','학도요','청다리도요','청다리도요사촌','큰노랑발도요','제비물떼새','흰제비갈매기','세가락갈매기','북극흰갈매기','목테갈매기','긴목갈매기','붉은부리갈매기','검은머리갈매기','꼬마갈매기','고대갈매기','큰검은머리갈매기','괭이갈매기','갈매기','수리갈매기','흰갈매기','작은흰갈매기','작은흰갈매기','작은재갈매기','옅은재갈매기','재갈매기','한국재갈매기','큰재갈매기','줄무늬노랑발갈매기','줄무늬노랑발갈매기','큰부리제비갈매기','붉은부리큰제비갈매기','큰제비갈매기','뿔제비갈매기','쇠제비갈매기','알류샨제비갈매기','에위니아제비갈매기','검은등제비갈매기','긴꼬리제비갈매기','제비갈매기','제비갈매기','붉은발제비갈매기','구레나룻제비갈매기','흰죽지제비갈매기','검은제비갈매기','큰도둑갈매기','넓적꼬리도둑갈매기','북극도둑갈매기','긴꼬리도둑갈매기','큰부리바다오리','바다오리','흰눈썹바다오리','알락쇠오리','바다쇠오리','뿔쇠오리','작은바다오리','뿔바다오리','흰수염바다오리','댕기바다오리','아비','큰회색머리아비','회색머리아비','흰부리아비','검은등알바트로스','알바트로스','바다제비','흰배슴새','슴새','쇠부리슴새','붉은발슴새','검은슴새','먹황새','황새','큰군함조','군함조','푸른얼굴얼가니새','붉은발얼가니새','갈색얼가니새','붉은뺨가마우지','쇠가마우지','가마우지','민물가마우지','검은머리흰따오기','따오기','적갈색따오기','노랑부리저어새','저어새','알락해오라기','덤불해오라기','큰덤불해오라기','열대붉은해오라기','검은해오라기','붉은해오라기','푸른눈테해오라기','해오라기','검은댕기해오라기','흰날개해오라기','황로','왜가리','붉은왜가리','중대백로','중대백로','대백로','중백로','쇠백로','흑로','노랑부리백로','큰사다새','사다새','물수리','검은어깨매','수염수리','벌매','검은댕기수리','고산대머리수리','독수리','관수리','뿔매','항라머리검독수리','흰점어깨수리','초원수리','흰죽지수리','검독수리','흰배줄무늬수리','붉은배새매','조롱이','작은새매','새매','참매','참매','흰참매','개구리매','잿빛개구리매','알락개구리매','솔개','흰꼬리수리','참수리','왕새매','털발말똥가리','큰말똥가리','말똥가리','가면올빼미','큰소쩍새','소쩍새','흰올빼미','수리부엉이','올빼미','긴점박이올빼미','긴꼬리올빼미','금눈쇠올빼미','솔부엉이','칡부엉이','쇠부엉이','후투티','파랑새','호반새','청호반새','물총새','뿔호반새','개미잡이','아물쇠딱다구리','쇠딱다구리','세가락딱다구리','쇠오색딱다구리','붉은배오색딱다구리','오색딱다구리','큰오색딱다구리','크낙새','까막딱다구리','청딱다구리','황조롱이','비둘기조롱이','쇠황조롱이','새호리기','헨다손매','흰매','매','팔색조','푸른날개팔색조','회색숲제비','할미새사촌','검은가슴할미새사촌','검은할미새사촌','칡때까치','때까치','노랑때까치','노랑때까치','홍때까치','넓은이마홍때까치','붉은등때까치','긴꼬리때까치','재때까치','물때까치','꾀꼬리','바람까마귀','회색바람까마귀','검은바람까마귀','북방긴꼬리딱새','긴꼬리딱새','어치','물까치','까치','잣까마귀','붉은부리까마귀','갈까마귀','집까마귀','떼까마귀','까마귀','큰부리까마귀','큰까마귀','황여새','홍여새','회색머리노랑딱새','진박새','노랑배진박새','곤줄박이','쇠박새','북방쇠박새','노랑배박새','노랑배박새','박새','스윈호오목눈이','수염오목눈이','남방종다리','종다리','뿔종다리','해변종다리','쇠종다리','북방쇠종다리','흰날개종다리','직박구리','흰머리검은직박구리','검은이마직박구리','갈색제비','제비','바위산제비','흰턱제비','흰털발제비','귀제비','휘파람새','섬휘파람새','숲새','오목눈이','오목눈이','흰머리오목눈이','연노랑눈썹솔새','노랑눈썹솔새','노랑허리솔새','쇠긴다리솔새사촌','긴다리솔새사촌','노랑배솔새사촌','솔새사촌','연노랑솔새','검은다리솔새','산솔새','버들솔새','사할린되솔새','되솔새','솔새','큰솔새','쇠솔새','노랑배솔새','히말라야산솔새','개개비','쇠개개비','풀쇠개개비','우수리개개비','북방쇠개개비','덤불개개비','큰부리개개비','쇠덤불개개비','붉은허리개개비','큰개개비','북방개개비','알락꼬리쥐발귀','섬개개비','쥐발귀개개비','점무늬가슴쥐발귀','개개비사촌','비늘무늬덤불개개비','쇠흰턱딱새','꼬리치레','붉은머리오목눈이','한국동박새','작은동박새','동박새','상모솔새','굴뚝새','쇠동고비','동고비','나무발발이','검은뿔찌르레기','검은머리갈색찌르레기','붉은부리찌르레기','찌르레기','북방쇠찌르레기','쇠찌르레기','잿빛쇠찌르레기','분홍찌르레기','흰점찌르레기','귤빛지빠귀','흰눈썹지빠귀','호랑지빠귀','되지빠귀','검은지빠귀','대륙검은지빠귀','갈색지빠귀','흰눈썹붉은배지빠귀','흰배지빠귀','붉은배지빠귀','검은목지빠귀','붉은목지빠귀','노랑지빠귀','개똥지빠귀','회색머리지빠귀','붉은날개지빠귀','큰점지빠귀','제비딱새','솔딱새','쇠솔딱새','갈색솔딱새','회색머리딱새','붉은가슴딱새','큰유리새','대륙큰유리새','파랑딱새','꼬까울새','쇠유리새','울새','붉은가슴울새','흰눈썹울새','진홍가슴','유리딱새','흰눈썹황금새','북방황금새','황금새','황금새','남방황금새','노랑딱새','흰꼬리딱새','붉은가슴흰꼬리딱새','검은머리딱새','흰목딱새','딱새','부채꼬리바위딱새','흰머리바위딱새','바다직박구리','바다직박구리','푸른바다직박구리','꼬까직박구리','검은딱새','검은뺨딱새','사막딱새','긴다리사막딱새','검은꼬리사막딱새','검은등사막딱새','물까마귀','집참새','섬참새','참새','얼룩무늬납부리새','바위종다리','멧종다리','쇠바위종다리','물레새','긴발톱할미새','긴발톱할미새','흰눈썹북방긴발톱할미새','흰눈썹긴발톱할미새','북방긴발톱할미새','노랑머리할미새','노랑할미새','알락할미새','알락할미새','흰이마알락할미새','시베리아알락할미새','검은턱할미새','백할미새','검은등흰이마할미새','검은등할미새','큰밭종다리','쇠밭종다리','풀밭종다리','나무밭종다리','힝둥새','흰등밭종다리','한국밭종다리','붉은가슴밭종다리','밭종다리','옅은밭종다리','푸른머리되새','되새','콩새','밀화부리','큰부리밀화부리','솔양진이','멋쟁이새','바위양진이','갈색양진이','붉은양진이','긴꼬리홍양진이','양진이','방울새','홍방울새','쇠홍방울새','솔잣새','흰죽지솔잣새','검은머리방울새','긴발톱멧새','흰멧새','노랑멧새','흰머리멧새','바위멧새','멧새','점박이멧새','회색머리멧새','흰배멧새','붉은뺨멧새','쇠붉은뺨멧새','노랑눈썹멧새','쑥새','노랑턱멧새','검은머리촉새','꼬까참새','검은머리멧새','붉은머리멧새','무당새','촉새','촉새','섬촉새','검은멧새','북방검은머리쑥새','쇠검은머리쑥새','검은머리쑥새','흰정수리멧새','노랑정수리멧새','초원멧새', '야자잎검은유황앵무'];
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont('Georgia');
  textAlign(LEFT, TOP);
  spawnTimer = 0;
  // score-based difficulty — no slider UI

  // Hidden input to support IME (Korean) and reliable character commits
  hiddenInput = createInput('');
  hiddenInput.position(-9999, -9999);
  hiddenInput.style('opacity', '0');
  hiddenInput.attribute('autocomplete', 'off');
  hiddenInput.attribute('autocapitalize', 'off');
  hiddenInput.elt.spellcheck = false;
  hiddenInput.input(onHiddenInput);
  hiddenInput.elt.addEventListener('keydown', onHiddenKeyDown);
  // IME composition events: only process committed text on compositionend
  hiddenInput.elt.addEventListener('compositionstart', () => { isComposing = true; });
  hiddenInput.elt.addEventListener('compositionend', (e) => {
    isComposing = false;
    // If we already completed the word during compositionupdate, skip handling here
    if (skipNextCompositionEnd) {
      skipNextCompositionEnd = false;
      if (selected) selected.composing = '';
      currentComposing = '';
      hiddenInput.value('');
      return;
    }
    const data = e.data || hiddenInput.value();
    if (data && data.length > 0) {
      appendStringToAttempt(data);
    }
    currentComposing = '';
    if (selected) selected.composing = '';
    hiddenInput.value('');
  });
  // handle composition updates: set composing preview and auto-complete if exact match
  hiddenInput.elt.addEventListener('compositionupdate', (e) => {
    const data = e.data || '';
    currentComposing = data;
    const combined = currentAttempt + currentComposing;
    if (combined.length > 0) {
      const foundIdx = words.findIndex(w => w.text === combined);
      if (foundIdx >= 0) {
        const w = words[foundIdx];
        score += getPointsForWord(w.text.length);
        updateLevelFromScore();
        words.splice(foundIdx, 1);
        currentAttempt = '';
        currentComposing = '';
        hiddenInput.value('');
        skipNextCompositionEnd = true;
      }
    }
  });
  // do not focus here — focus when the real game starts
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  background(25, 40, 60);

  // Route between screens
  if (gameState === 'title') {
    drawTitleScreen();
    return;
  }
  if (gameState === 'about') {
    drawAboutScreen();
    return;
  }

  // keep hidden input focused so IME works — only during playing
  try {
    if (document && hiddenInput && document.activeElement !== hiddenInput.elt) {
      hiddenInput.elt.focus();
    }
  } catch (e) {}

  if (gameOver) {
    drawHUD();
    fill(200, 0, 0);
    textAlign(CENTER, CENTER);
    textSize(48);
    text('당신은 새 이름을 더 이상 버티지 못했습니다.', width / 2, height / 2 - 40);
    textSize(20);
     fill(250, 230, 0);
    text('ESC 버튼을 누르면 다시 시작합니다.', width / 2, height / 2 + 20);
    return;
  }

  // brief level-up indicator
  try {
    if (millis() < levelUpUntil) {
      push();
      textAlign(CENTER, CENTER);
      textSize(28);
      fill(255, 230, 120);
      text('Level up!', width / 2, height / 2 - 80);
      pop();
    }
  } catch (e) {}

  // spawn words
  spawnTimer++;
  if (spawnTimer >= spawnInterval) {
    // spawn multiple words per tick. Grow spawn count much more slowly so volume
    // doesn't explode early; emphasize speed increases instead.
    const lvl = computeLevel(score);
    // Only spawn one word at a time (user asked no simultaneous >1),
    // but increase spawn frequency (throughput) instead of simultaneous count.
    spawnWord(0);
    spawnTimer = 0;
    // increase throughput: shorten interval gradually; after level 11, speed growth is less aggressive
    // compute a base interval; after level 11 shorten it by ~1.5x to increase throughput
    const baseInterval = max(40, 240 - lvl * 8 - Math.floor(score / 200));
    // throughput increases by 1.5% per level (multiplicative)
    const throughputFactor = Math.pow(1.015, lvl - 1);
    let intervalAdjusted = Math.max(10, Math.round(baseInterval / throughputFactor));
    // keep a minimum floor
    spawnInterval = Math.max(8, intervalAdjusted);
  }

  // update and draw words
  // determine typing target based on currentAttempt/currentComposing
  const combinedBuffer = currentAttempt + currentComposing;
  typingTarget = null;
  if (combinedBuffer.length > 0 || currentAttempt.length > 0) {
    // candidates where committed prefix matches; if no committed part, use composing preview
    let candidates = [];
    if (currentAttempt.length > 0) {
      candidates = words.filter(w => w.text.startsWith(currentAttempt));
    } else {
      candidates = words.filter(w => w.text.startsWith(combinedBuffer));
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.y - a.y);
      typingTarget = candidates[0];
    }
  }
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i];
    w.update();
    w.draw();

    if (w.y > height - 30) {
      // word reached bottom
      words.splice(i, 1);
      if (selected === w) selected = null;
      lives -= 1;
      if (lives <= 0) {
        gameOver = true;
      }
    }
  }

  drawHUD();
  drawTypingStatus();
}

// Typing status line at bottom center showing committed + composing input
function drawTypingStatus() {
  const committed = currentAttempt || '';
  const composing = currentComposing || '';
  const status = committed + composing;
  push();
  textAlign(CENTER, BOTTOM);
  // user requested to reduce typing-status size by half and make it fluorescent yellow
  textSize(18 * 2);
  fill(204, 255, 0); // fluorescent yellow
  const y = height - 6;
  text(status, width / 2, y);
  pop();
}

function drawHUD() {
  // score, lives, level, typed buffer
  fill(255);
  textAlign(LEFT, TOP);
  textSize(50);
  text('' + score, 12, 12);
  // draw lives as bird pictograms
  const birdEmoji = '                               🦆';
  let livesX = 12;
  const birdSize = 18;
  textSize(birdSize);
  for (let i = 0; i < lives; i++) {
    text(birdEmoji, livesX, 36);
    livesX += birdSize + 4;
  }
  text('Level: ' + level, 12, 60);

  // show currently selected word and typed progress
  // (Left-side 'Target' hint removed per user request.)

  // instructions
  fill(160);
  textSize(13);
}

// --- Title / About screens ---
function drawTitleScreen() {
  push();
  background(25, 40, 60);
  // Title in yellow, center
  textAlign(CENTER, CENTER);
  textSize(64);
  // try to use Gungsuh (궁서체) if available
  textFont('궁서체');
  fill(255, 230, 0);
  text('한국의새 타자연습', width / 2, height / 2 - 60);
  // small author line below
  textFont('돋움');
  textSize(14);
  fill(255);
  text('큰재갈매기 제작(Ver.1)', width / 2, height / 2);
  pop();

  // left-bottom '게임 시작' button
  drawLeftBottomButton('게임 시작');
}

function drawAboutScreen() {
  push();
  background(25, 40, 60);
  // About title
  textAlign(CENTER, TOP);
  textSize(40);
  fill(255, 230, 0);
  textFont('궁서체');
  text('한국의새 타자연습\n 게임설명', width / 2, 40);
  // placeholder content
  textSize(18);
  fill(230);
  const aboutY = 140;
  textAlign(CENTER, TOP);
  textFont('돋움');
  text('\n\n\n\n\n\n\n내려오는 새 이름을 타이핑하세요.\n\n 새 이름이 놓치면 목숨 하나가 소멸합니다.\n\n새 이름이 짧을수록 점수가 높으며, 길수록 점수가 작습니다.\n\n 가장 높은 점수를 받으면 됩니다.\n\n\n\n\n\n\n\n\n\n 본 게임은 크롬과 PC버전에 최적화 되어있습니다.\n\n 새 이름은 2023 야조회 종목록을 참고했습니다. \n\n 오류, 이상, 피드백, 문의는 큰재갈매기(ekfkddj03@naver.com 또는 야조회 톡방)으로 문의 바랍니다.', width / 2, aboutY);
  pop();

  // left-bottom '게임 시작' button to actually start playing
  drawLeftBottomButton('게임 시작');
}

function drawLeftBottomButton(label) {
  const bx = 12;
  const by = height - 62;
  const bw = 160;
  const bh = 48;
  push();
  textAlign(LEFT, TOP);
  // button background
  fill(40, 120);
  rect(bx, by, bw, bh, 6);
  fill(255);
  textSize(18);
  text(label, bx + 12, by + 12);
  pop();
}

function mousePressed() {
  // detect clicks on the left-bottom button and navigate screens
  const bx = 12;
  const by = height - 62;
  const bw = 160;
  const bh = 48;
  if (mouseX >= bx && mouseX <= bx + bw && mouseY >= by && mouseY <= by + bh) {
    if (gameState === 'title') {
      gameState = 'about';
      return false;
    } else if (gameState === 'about') {
      // start the actual game
      gameState = 'playing';
      restartGame();
      // focus the hidden input so IME opens
      try { hiddenInput.elt.focus(); } catch (e) {}
      return false;
    }
  }
  return true;
}

function spawnWord(index) {
  // default call: spawnWord() or spawnWord(index) — forward to spawnWordWithIndex
  return spawnWordWithIndex(typeof index === 'number' ? index : 0);
}

// spawnWordWithIndex(index) - spawns a single word; index is used to stagger initial Y and jitter X
function spawnWordWithIndex(index) {
  const t = pickWordByScore();
  // base x with small jitter so multiple simultaneous spawns don't stack exactly
  const baseX = random(40, width - 140);
  const x = baseX + random(-30, 30);
  // stagger start Y so words don't overlap visually when spawned together
  const yStart = -20 - index * Math.round(20 * FONT_SCALE);

  // speed increases with difficulty and score; compute using a capped speed level
  const rawLvl = computeLevel(score);
  // cap speed at level 12 (user requested level 12 be the fastest)
  const speedLvl = Math.min(rawLvl, 12);
  // MORE CONSERVATIVE SPEEDS: lower base coefficients so everything is slower
  // base coefficient and per-level coefficient reduced; score contribution reduced
  let base = (0.12 + speedLvl * 0.12 + (Math.floor(score / 400)) * 0.03 + score * 0.0008);
  if (speedLvl <= 8) base *= 0.5;
  else if (speedLvl <= 12) base *= 0.6;
  const len = t.length || 1;
  // per-word variability so each spawned word falls at its own pace
  // reduce per-letter and random contributions to slow down words
  const variability = random(0.7, 1.05);
  const speed = (base + len * 0.03 + random() * 0.15) * variability;
  const fw = new FallingWord(t, x, yStart, speed);
  // If this is a long (7+) word, mark it red so players notice it.
  // Red words should use a fixed speed equal to the speed at level 12 (all difficulties same speed).
  if (t.length >= 7) {
    fw.isRed = true;
    // compute speed for level 15 deterministically (no variability) so red words
    // descend at a near-level-15 pace regardless of current level
    const lvl15 = 15;
    let base15 = (0.12 + lvl15 * 0.12 + (Math.floor(0 / 400)) * 0.03 + 0 * 0.0008);
    if (lvl15 <= 8) base15 *= 0.5; else if (lvl15 <= 12) base15 *= 0.6;
    const speed15 = (base15 + len * 0.03);
    fw.speed = speed15; // fixed speed regardless of current level
  }
  words.push(fw);
  // record spawn time so we avoid repeating this exact string for RECENT_BLOCK_MS
  try { lastSpawnMillis[t] = millis(); } catch (e) {}
}

// Score mapping by word length (Hangul syllable blocks count)
function getPointsForWord(len) {
  // New scoring (user requested):
  // 1-2글자 = 20점
  // 3-4글자 = 15점
  // 5-6글자 = 13점
  // 7글자 = 10점
  // 8글자 = 7점
  // 9글자 = 5점
  if (len <= 2) return 30;
  if (len <= 4) return 15;
  if (len <= 6) return 13;
  if (len === 7) return 10;
  if (len === 8) return 7;
  if (len === 9) return 5;
  return 5;
}

// Compute level from score using thresholds. Supports up to level 50.
function computeLevel(sc) {
  if (sc <= 0) return 1;
  // thresholds: 100,200,300,...,1000,1500,2000 then +500 per level
  const thresholds = [];
  // add 100..1000 by 100
  for (let s = 100; s <= 1000; s += 100) thresholds.push(s);
  // then 1500, 2000
  thresholds.push(1500, 2000);
  // fill up to 50 levels by adding 500 increments after 2000
  let next = 2500;
  while (thresholds.length < 49) { // we already have thresholds for levels 2..(thresholds.length+1)
    thresholds.push(next);
    next += 500;
  }

  // level is 1 + number of thresholds <= score
  let lvl = 1;
  for (const t of thresholds) {
    if (sc >= t) lvl++;
    else break;
  }
  return Math.min(50, lvl);
}

// Update level based on current score and trigger a short level-up display when increased
function updateLevelFromScore() {
  const newLevel = computeLevel(score);
  if (newLevel > level) {
    level = newLevel;
    try { levelUpUntil = millis() + LEVEL_UP_DISPLAY_MS; } catch (e) { levelUpUntil = Date.now() + LEVEL_UP_DISPLAY_MS; }
  } else {
    level = newLevel;
  }
}


class FallingWord {
  constructor(text, x, y, speed) {
    this.text = text;
    this.x = x;
    this.y = y;
    this.speed = speed;
    this.input = ''; // what the player has typed for this word
    this.error = false; // whether the input contains a typo
    this.composing = ''; // temporary composition string (IME in-progress)
    this.isRed = false; // special long-word highlight
  }

  update() {
    this.y += this.speed;
  }

  draw() {
    push();
    // scale main flying-word font by FONT_SCALE (~1.5x)
    textSize(14 * FONT_SCALE);
    // draw a subtle shadow then the word in default color; no realtime feedback
    // shadow
    fill(0, 120);
    text(this.text, this.x + 2, this.y + 2);
    // main color: red for special long words, otherwise white
    if (this.isRed) fill(220, 80, 80);
    else fill(255);
    text(this.text, this.x, this.y);
    pop();
  }

  matchesNext(ch) {
    // next expected char is at input.length
    const combined = this.input + this.composing;
    if (combined.length >= this.text.length) return false;
    return this.text.charAt(combined.length).toLowerCase() === ch.toLowerCase();
  }

  appendChar(ch) {
    this.input += ch;
    // if input is a correct prefix of the word
    if (this.text.startsWith(this.input)) {
      this.error = false;
      if (this.input.length === this.text.length) return 'complete';
      return 'ok';
    } else {
      this.error = true;
      return 'error';
    }
  }

  undo() {
    if (this.input.length > 0) this.input = removeLastGrapheme(this.input);
    this.error = !this.text.startsWith(this.input);
  }

  isComplete() {
    return !this.error && this.input.length >= this.text.length;
  }
}

function keyTyped() {
  if (gameOver) return;
  // ignore non-printable
  // Keep keyTyped as a fallback for non-IME input (English)
  const ch = key;
  if (!ch || ch.length !== 1) return;
  processChar(ch);
}

function keyPressed() {
  if (keyCode === BACKSPACE) {
    // fallback backspace handling: prefer deleting from the current attempt
    if (currentAttempt.length > 0) {
      if (DEBUG_GRAPHEME) console.log('BACKSPACE (keyPressed): currentAttempt="' + currentAttempt + '"');
      currentAttempt = removeLastGrapheme(currentAttempt);
    } else if (selected) {
      selected.undo();
    }
    return false; // prevent browser navigation
  }

  if (keyCode === ENTER) {
    // clear selection
    selected = null;
  }

  if (keyCode === ESCAPE) {
    restartGame();
  }
}

// Process a committed character from either the hidden input (IME) or keyTyped fallback
function processChar(ch) {
  // process non-IME single characters by appending to currentAttempt
  if (gameOver) return;
  currentAttempt += ch;
  // if currentAttempt (or with composing) matches any word exactly, remove it
  const combined = currentAttempt + currentComposing;
  const foundIdx = words.findIndex(w => w.text === combined || w.text === currentAttempt);
  if (foundIdx >= 0) {
    const w = words[foundIdx];
    score += getPointsForWord(w.text.length);
    updateLevelFromScore();
    words.splice(foundIdx, 1);
    currentAttempt = '';
    currentComposing = '';
    hiddenInput.value('');
    selected = null;
  }
}

// Append a string (possibly multi-char) to the currently selected word.
function appendStringToSelected(str) {
  if (gameOver) return;
  if (!str || str.length === 0) return;

  // if no selected, try to pick one based on the first character
  if (!selected) {
    const first = str.charAt(0);
    let candidates = words.filter(w => w.matchesNext(first));
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.y - a.y);
      selected = candidates[0];
    }
  }

  if (!selected) return;

  for (const ch of Array.from(str)) {
    const res = selected.appendChar(ch);
    if (res === 'complete') {
      score += Math.ceil(selected.text.length * 1);
      updateLevelFromScore();
      const idx = words.indexOf(selected);
      if (idx >= 0) words.splice(idx, 1);
      selected = null;
      break;
    }
  }
}

// Append committed text to the current typing attempt (used for IME commits)
function appendStringToAttempt(str) {
  if (gameOver) return;
  if (!str || str.length === 0) return;
  currentAttempt += str;
  // check for exact match
  const combined = currentAttempt + currentComposing;
  const foundIdx = words.findIndex(w => w.text === combined || w.text === currentAttempt);
  if (foundIdx >= 0) {
    const w = words[foundIdx];
    score += getPointsForWord(w.text.length);
    updateLevelFromScore();
    words.splice(foundIdx, 1);
    currentAttempt = '';
    currentComposing = '';
    hiddenInput.value('');
    selected = null;
  }
}

// Pick a word from the pool biased by current score: start with short words (1-4 chars)
// and gradually allow longer words as score increases. We weight shorter words more strongly.
function pickWordByScore() {
  // increase max length more slowly (every 100 points)
  const scoreStage = Math.floor(score / 100);
  const maxLen = Math.min(16, 4 + scoreStage); // start <=4, grow up to 16

  // bias toward longer words as level increases

  // filter candidates up to maxLen, with additional rules for 6+ and 7+ lengths by level
  const lvl = computeLevel(score);
  function chance6(l) {
    if (l < 5) return 0;
    if (l < 15) return 0.02;
    if (l >= 15 && l < 25) {
      const t = (l - 15) / (25 - 15);
      return 0.02 + t * (0.35 - 0.02);
    }
    return 0.5;
  }
  function chance7(l) {
    // one-time test boost: if enabled and level >=5, return 50% once
    if (oneTimeBoost7 && l >= 5) {
      oneTimeBoost7 = false;
      return 0.5;
    }
    // ramp 7+ probability from 0 at <5 to 5% at lvl5, then up to 15% by lvl20
    if (l < 5) return 0;
    if (l < 20) {
      const t = (l - 5) / (20 - 5);
      return 0.05 + t * (0.15 - 0.05);
    }
    return 0.15;
  }

  const candidates = pool.filter(w => {
    if (!w) return false;
    const L = w.length || 0;
    if (L > maxLen) return false;
    // block recent repeats (1 minute)
    const last = lastSpawnMillis[w];
    if (last && (millis() - last) < RECENT_BLOCK_MS) return false;
    // For 7+ length words: allowed from level 5 with a ramped probability
    if (L >= 7) {
      const p = chance7(lvl);
      return Math.random() < p;
    }
    // For 6-letter words keep earlier progressive probability (rare early)
    if (L >= 6) {
      const p = chance6(lvl);
      return Math.random() < p;
    }
    return true;
  });
  if (candidates.length === 0) return random(pool);

  // build weighted array favoring shorter words: weight = (maxLen - len + 1)
  const weighted = [];
  for (const w of candidates) {
    // reduce short-word bias as level increases so longer words appear more often
    const shortBiasReduction = Math.floor((lvl - 1) / 4); // every 4 levels reduce short bias
    let weight = Math.max(1, (maxLen - w.length + 1) - shortBiasReduction);
    // additionally slightly boost weight for longer words at higher levels
    if (lvl >= 5 && w.length >= Math.max(4, Math.floor(maxLen * 0.6))) {
      weight += Math.min(3, Math.floor((lvl - 4) / 4));
    }
    for (let i = 0; i < weight; i++) weighted.push(w);
  }
  // if still empty fallback
  if (weighted.length === 0) return random(pool);
  return random(weighted);
}

// Called when the hidden input value changes (works with IME commits)
function onHiddenInput() {
  // ignore intermediate composition updates; process only when not composing
  if (isComposing) return;
  const val = hiddenInput.value();
  if (val.length > 0) {
    // append the committed string to currentAttempt (handles multi-char commits)
    appendStringToAttempt(val);
    hiddenInput.value('');
  }
}

function onHiddenKeyDown(e) {
  // handle backspace when there's nothing in the input (user pressed backspace to delete typed chars)
  if (e.key === 'Backspace') {
    if (!hiddenInput.value()) {
      if (currentAttempt.length > 0) {
        // remove last committed grapheme from attempt
        if (DEBUG_GRAPHEME) console.log('BACKSPACE (hidden): currentAttempt="' + currentAttempt + '"');
        currentAttempt = removeLastGrapheme(currentAttempt);
      } else if (selected) {
        selected.undo();
      }
      e.preventDefault();
    }
  } else if (e.key === 'Enter') {
    // clear selection
    selected = null;
    currentAttempt = '';
    currentComposing = '';
    hiddenInput.value('');
    e.preventDefault();
  } else if (e.key === 'Escape') {
    restartGame();
    e.preventDefault();
  }
}

function restartGame() {
  words = [];
  spawnTimer = 0;
  spawnInterval = 120;
  // if TEST_START_LEVEL is set, compute minimal score to reach that level
  if (TEST_START_LEVEL && TEST_START_LEVEL > 1) {
    score = getMinScoreForLevel(TEST_START_LEVEL);
  } else {
    score = 0;
  }
  lives = 9;
  level = 1;
  selected = null;
  gameOver = false;
}

function max(a, b) { return a > b ? a : b; }

