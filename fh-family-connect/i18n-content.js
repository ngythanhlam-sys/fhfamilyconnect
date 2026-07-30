/**
 * Clinical content translations — Mandarin, Malay, Tamil.
 *
 * Separated from i18n.js purely for file size. Education articles, FAQs and the
 * assistant's knowledge base are keyed by their English text so the seeder can
 * resolve the row id; milestones and services are keyed by their stable code
 * and stored as ui_strings, because those tables use text primary keys.
 */

/* ------------------------------------------- education_content (12 rows) -- */

export const EDUCATION_FULL = {
  'People carry the FH gene globally': {
    zh: ['全球FH基因携带率', 'FH是世界上最常见的遗传疾病之一，但患者中不到5%知道自己患病。'],
    ms: ['Orang membawa gen FH di seluruh dunia', 'FH adalah salah satu keadaan warisan paling biasa di dunia, namun kurang daripada 5% pengidapnya tahu.'],
    ta: ['உலகளவில் FH மரபணு உள்ளவர்கள்', 'FH உலகின் மிகவும் பொதுவான மரபுவழி நிலைகளில் ஒன்று, ஆனால் அது உள்ளவர்களில் 5%-க்கும் குறைவானவர்களே அறிந்திருக்கிறார்கள்.'],
  },
  'Chance close relatives are also at risk': {
    zh: ['近亲同样面临风险的概率', 'FH属于常染色体显性遗传：确诊者的每位一级亲属都有二分之一的机会携带相同的基因变异。'],
    ms: ['Kemungkinan saudara terdekat juga berisiko', 'FH adalah autosomal dominan: setiap saudara peringkat pertama mempunyai peluang satu dalam dua membawa varian yang sama.'],
    ta: ['நெருங்கிய உறவினர்களும் ஆபத்தில் இருக்கும் வாய்ப்பு', 'FH ஆட்டோசோமல் டாமினன்ட்: கண்டறியப்பட்டவரின் ஒவ்வொரு முதல்-நிலை உறவினருக்கும் இரண்டில் ஒரு வாய்ப்பு உள்ளது.'],
  },
  'FEATURED: Understanding FH': {
    zh: ['专题：认识FH', '观看这段解说影片，了解家族性高胆固醇血症如何影响整个家庭，以及为何及早行动至关重要。'],
    ms: ['PILIHAN: Memahami FH', 'Tonton video penerangan ini tentang bagaimana Hiperkolesterolemia Keluarga menjejaskan keluarga, dan mengapa tindakan awal penting.'],
    ta: ['சிறப்பு: FH-ஐப் புரிந்துகொள்வது', 'குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா குடும்பங்களை எவ்வாறு பாதிக்கிறது, முன்கூட்டிய நடவடிக்கை ஏன் முக்கியம் என்பதை விளக்கும் காணொளியைப் பாருங்கள்.'],
  },
  'Your voice is lifesaving': {
    zh: ['您的开口能救命', '分享您的FH诊断并非制造恐慌或耻辱。因为FH完全由基因决定，及早发现即可100%预防。开启这段对话，是您能给一级血亲最有力的健康礼物。'],
    ms: ['Suara anda menyelamatkan nyawa', 'Berkongsi diagnosis FH anda bukan tentang menimbulkan kebimbangan atau stigma. Kerana FH sepenuhnya genetik, ia 100% boleh dicegah apabila dikesan awal. Memulakan perbualan ini adalah hadiah kesihatan paling berkuasa yang boleh anda berikan kepada saudara sedarah peringkat pertama.'],
    ta: ['உங்கள் குரல் உயிர்காக்கும்', 'உங்கள் FH நோயறிதலைப் பகிர்வது கவலையையோ களங்கத்தையோ உருவாக்குவது அல்ல. FH முற்றிலும் மரபணு சார்ந்தது என்பதால், முன்கூட்டியே கண்டறியப்பட்டால் 100% தடுக்கக்கூடியது. இந்த உரையாடலைத் தொடங்குவது உங்கள் நெருங்கிய ரத்த உறவினர்களுக்கு நீங்கள் அளிக்கக்கூடிய மிகச் சிறந்த சுகாதாரப் பரிசு.'],
  },
  'The impact of early action': {
    zh: ['及早行动的影响', '通过级联筛查及早发现FH，您的家人便能开始简单而高效的治疗（如他汀类药物），将心脏风险降回完全正常的水平。'],
    ms: ['Kesan tindakan awal', 'Dengan mengenal pasti FH awal melalui saringan kaskad, ahli keluarga anda boleh memulakan rawatan mudah dan sangat berkesan (seperti statin) yang menurunkan risiko jantung kembali ke garis dasar normal.'],
    ta: ['முன்கூட்டிய நடவடிக்கையின் தாக்கம்', 'அடுக்கு பரிசோதனை மூலம் FH-ஐ முன்கூட்டியே கண்டறிவதன் மூலம், உங்கள் குடும்ப உறுப்பினர்கள் எளிய, மிகவும் பயனுள்ள சிகிச்சைகளைத் (ஸ்டேடின் போன்ற) தொடங்கி இதய ஆபத்தை இயல்பு நிலைக்குக் குறைக்கலாம்.'],
  },
  'Normalising the journey': {
    zh: ['让这段历程回归平常', 'FH并非饮食或生活方式失败所致的疾病。把它视为家族共有的特征——就像血型或眼睛颜色——能消除责怪，让对话更容易开始。'],
    ms: ['Menormalkan perjalanan ini', 'FH bukan penyakit akibat diet atau kegagalan gaya hidup. Menganggapnya sebagai ciri keluarga yang dikongsi — seperti jenis darah atau warna mata — menghilangkan tuduhan dan memudahkan perbualan.'],
    ta: ['இந்தப் பயணத்தை இயல்பாக்குதல்', 'FH உணவு அல்லது வாழ்க்கை முறைத் தோல்வியால் வரும் நோய் அல்ல. இதை ரத்தப் பிரிவு அல்லது கண் நிறம் போன்ற பொதுவான குடும்பப் பண்பாகக் கருதுவது பழி சுமத்துவதை நீக்கி உரையாடலை எளிதாக்குகிறது.'],
  },
  'Give relatives a next step, not just news': {
    zh: ['给家人的不只是消息，而是下一步', '只有信息没有行动只会造成焦虑。请务必把消息与具体的下一步一起传达：在最近的综合诊疗所做一次有津贴的血液检测。'],
    ms: ['Beri saudara langkah seterusnya, bukan hanya berita', 'Maklumat tanpa tindakan menimbulkan kebimbangan. Sertakan berita dengan langkah konkrit seterusnya: satu ujian darah bersubsidi di poliklinik berdekatan.'],
    ta: ['உறவினர்களுக்குச் செய்தி மட்டுமல்ல, அடுத்த படியையும் கொடுங்கள்', 'நடவடிக்கை இல்லாத தகவல் கவலையை உருவாக்கும். செய்தியுடன் உறுதியான அடுத்த படியையும் இணைக்கவும்: அருகிலுள்ள பாலிகிளினிக்கில் ஒரு மானிய ரத்தப் பரிசோதனை.'],
  },
  'The power of proactive cascade screening': {
    zh: ['主动级联筛查的力量', 'FH常被称为"隐形风险"。许多人自觉健康、体能良好，但高LDL胆固醇自出生起便在动脉内悄悄累积。及早检测有如一道强大的生命防护。'],
    ms: ['Kuasa saringan kaskad proaktif', 'FH sering dipanggil "risiko halimunan". Ramai berasa sihat dan cergas sementara kolesterol LDL tinggi diam-diam terkumpul dalam arteri sejak lahir. Ujian awal bertindak sebagai perisai hidup yang besar.'],
    ta: ['செயலூக்க அடுக்கு பரிசோதனையின் சக்தி', 'FH பெரும்பாலும் "கண்ணுக்குத் தெரியாத ஆபத்து" எனப்படுகிறது. பலர் ஆரோக்கியமாக உணர்ந்தாலும், அதிக LDL கொலஸ்டிரால் பிறப்பிலிருந்தே தமனிகளில் அமைதியாகச் சேர்கிறது. முன்கூட்டிய பரிசோதனை ஒரு பெரிய உயிர்க் கவசம்.'],
  },
  '100% manageable & preventable': {
    zh: ['100%可管理与可预防', '及早发现后，FH不会带来额外风险。标准的每日药片能绕过肝脏问题，将您的风险降回与一般人群完全相同的水平。'],
    ms: ['100% boleh diurus & dicegah', 'Dengan pengesanan awal, FH tidak membawa risiko tambahan. Pil harian standard memintas masalah hati sepenuhnya, mengurangkan risiko anda kembali kepada tahap populasi umum.'],
    ta: ['100% நிர்வகிக்கக்கூடியது & தடுக்கக்கூடியது', 'முன்கூட்டிய கண்டறிதலுடன், FH கூடுதல் ஆபத்தைத் தராது. நிலையான தினசரி மாத்திரைகள் கல்லீரல் பிரச்சினையைக் கடந்து, உங்கள் ஆபத்தைப் பொது மக்கள் அளவுக்குக் குறைக்கின்றன.'],
  },
  'Why diet alone is not enough': {
    zh: ['为何仅靠饮食不够', 'FH是肝脏清除LDL胆固醇机制的缺陷，而非饮食所致。饮食与运动有帮助，但无法单独纠正潜在的遗传机制。'],
    ms: ['Mengapa diet sahaja tidak mencukupi', 'FH ialah kecacatan dalam cara hati membuang kolesterol LDL, bukan hasil daripada apa yang anda makan. Diet dan senaman membantu, tetapi tidak dapat membetulkan mekanisme genetik yang mendasarinya.'],
    ta: ['உணவு மட்டும் ஏன் போதாது', 'FH என்பது கல்லீரல் LDL கொலஸ்டிராலை அகற்றும் விதத்தில் உள்ள குறைபாடு, நீங்கள் உண்பதன் விளைவு அல்ல. உணவும் உடற்பயிற்சியும் உதவும், ஆனால் அடிப்படை மரபணு வழிமுறையைத் தாமாகச் சரிசெய்ய முடியாது.'],
  },
  'How to support your relative': {
    zh: ['如何支持您的家人', '得知自己有遗传性胆固醇问题可能令人感到孤单。您的支持对减轻压力、让护心生活成为常态起着无可替代的作用：把每日服药视为平常、一起准备低饱和脂肪的饭菜、陪同就诊。'],
    ms: ['Cara menyokong saudara anda', 'Mengetahui tentang kolesterol genetik boleh terasa terasing. Sokongan anda amat bernilai dalam mengurangkan tekanan dan menormalkan kehidupan sihat jantung: normalkan rutin harian, masak bersama makanan rendah lemak jenuh, dan hadiri temu janji bersama.'],
    ta: ['உங்கள் உறவினரை எவ்வாறு ஆதரிப்பது', 'மரபணு கொலஸ்டிரால் பற்றி அறிவது தனிமையாக உணரக்கூடும். மன அழுத்தத்தைக் குறைத்து இதய-ஆரோக்கிய வாழ்வை இயல்பாக்குவதில் உங்கள் ஆதரவு விலைமதிப்பற்றது: தினசரி வழக்கத்தை இயல்பாக்குங்கள், குறைந்த கொழுப்பு உணவுகளை ஒன்றாகச் சமையுங்கள், சந்திப்புகளுக்கு உடன் செல்லுங்கள்.'],
  },
  'Schedule your evaluation': {
    zh: ['安排您的评估', '在最靠近的综合诊疗所做一次简单的评估或诊断血液检测，即可获得明确答案。保护您自己，也保护您的下一代。'],
    ms: ['Jadualkan penilaian anda', 'Penilaian atau ujian darah diagnostik yang mudah di poliklinik berdekatan akan memberikan kejelasan mutlak. Lindungi diri anda dan generasi akan datang.'],
    ta: ['உங்கள் மதிப்பீட்டைத் திட்டமிடுங்கள்', 'அருகிலுள்ள பாலிகிளினிக்கில் எளிய மதிப்பீடு அல்லது கண்டறியும் ரத்தப் பரிசோதனை முழுமையான தெளிவைத் தரும். உங்களையும் உங்கள் எதிர்கால சந்ததியையும் பாதுகாக்கவும்.'],
  },
};

/* ------------------------------------------------------ faqs (7 rows) ----- */

export const FAQ_FULL = {
  'What is FH?': {
    zh: ['什么是FH？', '家族性高胆固醇血症（FH）是一种遗传疾病，会阻碍肝脏自然清除血液中的低密度脂蛋白（LDL，即"坏"胆固醇）。与可因生活方式、饮食或体重而波动的一般高胆固醇不同，FH自出生起便因基因变异而存在，需要积极的临床干预来维持心血管健康。'],
    ms: ['Apakah itu FH?', 'Hiperkolesterolemia Keluarga (FH) ialah keadaan genetik yang diwarisi yang menghalang hati daripada membuang kolesterol LDL ("jahat") daripada aliran darah secara semula jadi. Tidak seperti kolesterol tinggi biasa yang boleh berubah mengikut gaya hidup, diet atau berat badan, FH hadir sejak lahir akibat variasi gen dan memerlukan intervensi klinikal proaktif.'],
    ta: ['FH என்றால் என்ன?', 'குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா (FH) என்பது ஒரு மரபுவழி நிலை, இது கல்லீரல் ரத்தத்திலிருந்து LDL ("கெட்ட") கொலஸ்டிராலை இயற்கையாக அகற்றுவதைத் தடுக்கிறது. வாழ்க்கை முறை, உணவு அல்லது எடையால் மாறக்கூடிய சாதாரண அதிக கொலஸ்டிராலைப் போலன்றி, FH மரபணு மாற்றத்தால் பிறப்பிலிருந்தே உள்ளது மற்றும் செயலூக்கமான மருத்துவ சிகிச்சை தேவை.'],
  },
  'I tested positive — what is my risk?': {
    zh: ['我检测为阳性——我的风险有多高？', '未经治疗的FH会大幅提高早发冠心病的终生风险。及早治疗可使风险降回接近一般人群的水平。眼下最重要的行动是坚持治疗，并通知一级亲属。'],
    ms: ['Saya positif — apakah risiko saya?', 'FH yang tidak dirawat meningkatkan risiko penyakit jantung koronari awal secara ketara. Dirawat awal, risiko itu menurun kembali ke tahap populasi umum. Tindakan segera paling penting ialah kepatuhan rawatan serta memaklumkan saudara peringkat pertama.'],
    ta: ['நான் நேர்மறை — என் ஆபத்து என்ன?', 'சிகிச்சை பெறாத FH முன்கூட்டிய இதய நோய் ஆபத்தைக் கணிசமாக அதிகரிக்கிறது. முன்கூட்டியே சிகிச்சை பெற்றால் அந்த ஆபத்து பொது மக்கள் அளவுக்குக் குறையும். உடனடி முக்கிய நடவடிக்கை: சிகிச்சையைத் தொடர்வதும், முதல்-நிலை உறவினர்களுக்குத் தெரிவிப்பதும்.'],
  },
  "Why lifestyle alone isn't enough (medications)": {
    zh: ['为何仅靠生活方式不够（药物治疗）', '他汀类及其他降脂药物能纠正导致FH的特定受体问题。饮食与运动固然有益，但单靠它们通常只能降低FH患者所需降幅的一小部分。'],
    ms: ['Mengapa gaya hidup sahaja tidak mencukupi (ubat)', 'Statin dan ubat penurun lipid lain membetulkan masalah reseptor khusus yang menyebabkan FH. Diet dan senaman berharga, tetapi dengan sendirinya biasanya menurunkan LDL hanya sebahagian kecil daripada yang diperlukan dalam FH.'],
    ta: ['வாழ்க்கை முறை மட்டும் ஏன் போதாது (மருந்துகள்)', 'ஸ்டேடின்கள் மற்றும் பிற லிப்பிட் குறைப்பு மருந்துகள் FH-ஐ ஏற்படுத்தும் குறிப்பிட்ட ஏற்பி பிரச்சினையைச் சரிசெய்கின்றன. உணவும் உடற்பயிற்சியும் மதிப்புமிக்கவை, ஆனால் தனியாக அவை FH-இல் தேவைப்படுவதில் ஒரு பகுதியை மட்டுமே குறைக்கின்றன.'],
  },
  'How likely am I to have inherited it?': {
    zh: ['我遗传到的可能性有多大？', 'FH是常染色体显性遗传。如果父母、兄弟姐妹或子女确诊携带FH基因变异，无论您感觉多健康，您都有高达50%的机会携带相同的变异。'],
    ms: ['Berapa besar kemungkinan saya mewarisinya?', 'FH adalah autosomal dominan. Jika ibu bapa, adik-beradik atau anak mempunyai varian FH yang disahkan, anda mempunyai sehingga 50% peluang membawa varian yang sama, tidak kira betapa sihat anda berasa.'],
    ta: ['நான் அதைப் பெற்றிருக்கும் வாய்ப்பு எவ்வளவு?', 'FH ஆட்டோசோமல் டாமினன்ட். பெற்றோர், சகோதரர் அல்லது குழந்தைக்கு உறுதிசெய்யப்பட்ட FH மாறுபாடு இருந்தால், நீங்கள் எவ்வளவு ஆரோக்கியமாக உணர்ந்தாலும் அதே மாறுபாட்டைக் கொண்டிருக்க 50% வரை வாய்ப்பு உள்ளது.'],
  },
  'What does screening actually involve?': {
    zh: ['筛查具体包括什么？', '对大多数一级亲属而言，只需在综合诊疗所抽一次血，用时不到30分钟。若家族变异已知，基因评估中心可提供针对性的基因检测。'],
    ms: ['Apakah yang terlibat dalam saringan?', 'Bagi kebanyakan saudara peringkat pertama, ia hanya satu ujian darah di poliklinik, mengambil masa kurang 30 minit. Jika varian keluarga sudah diketahui, ujian genetik sasaran mungkin ditawarkan di Pusat Penilaian Genomik.'],
    ta: ['பரிசோதனையில் என்ன அடங்கும்?', 'பெரும்பாலான முதல்-நிலை உறவினர்களுக்கு, இது பாலிகிளினிக்கில் ஒரு ரத்தப் பரிசோதனை மட்டுமே, 30 நிமிடங்களுக்கும் குறைவு. குடும்ப மாறுபாடு தெரிந்திருந்தால், மரபணு மதிப்பீட்டு மையத்தில் இலக்கு மரபணு பரிசோதனை வழங்கப்படலாம்.'],
  },
  'Is my genetic data safe?': {
    zh: ['我的基因数据安全吗？', 'FH家庭连线只储存诊断"状态"，绝不储存完整基因报告。所有数据依据2012年个人数据保护法令与卫生部数据治理框架处理，您可在设置中自行控制各项同意开关，并有明文的数据保留政策。'],
    ms: ['Adakah data genetik saya selamat?', 'FH Family Connect menyimpan status diagnosis sahaja — bukan laporan genetik penuh anda. Data dikendalikan di bawah PDPA 2012 dan tadbir urus data MOH, dengan togol persetujuan berperingkat yang anda kawal dalam Tetapan serta dasar pengekalan data yang didokumenkan.'],
    ta: ['எனது மரபணு தரவு பாதுகாப்பானதா?', 'FH Family Connect நோயறிதல் நிலையை மட்டுமே சேமிக்கிறது — உங்கள் முழு மரபணு அறிக்கையை அல்ல. தரவு PDPA 2012 மற்றும் MOH தரவு நிர்வாகத்தின் கீழ் கையாளப்படுகிறது, அமைப்புகளில் நீங்கள் கட்டுப்படுத்தும் ஒப்புதல் விருப்பங்களுடன்.'],
  },
  'Will this affect my insurance?': {
    zh: ['这会影响我的保险吗？', '本应用不会与保险公司分享您的数据。关于告知义务的问题，请咨询您的保险公司或遗传咨询师，他们能针对您的具体保单提供建议。'],
    ms: ['Adakah ini menjejaskan insurans saya?', 'Aplikasi ini tidak berkongsi data anda dengan penanggung insurans. Soalan tentang kewajipan pendedahan harus dirujuk kepada penanggung insurans atau kaunselor genetik anda.'],
    ta: ['இது என் காப்பீட்டைப் பாதிக்குமா?', 'இந்த செயலி உங்கள் தரவை காப்பீட்டு நிறுவனங்களுடன் பகிர்வதில்லை. வெளிப்படுத்தல் கடமைகள் பற்றிய கேள்விகளை உங்கள் காப்பீட்டு நிறுவனம் அல்லது மரபணு ஆலோசகரிடம் கேளுங்கள்.'],
  },
};

/* ------------------------------------- kb_entries answers (12 topics) ----- */

export const KB_FULL = {
  what_is_fh: {
    zh: '家族性高胆固醇血症（FH）是一种遗传疾病：基因变异使肝脏无法正常清除LDL（"坏"）胆固醇，因此LDL自出生起便偏高，而非源于生活方式。全球约每250人中就有1人患病，一旦确诊便很容易管理。',
    ms: 'Hiperkolesterolemia Keluarga (FH) ialah keadaan warisan di mana variasi gen menghalang hati membuang kolesterol LDL ("jahat") dengan betul. LDL tinggi sejak lahir, bukan akibat gaya hidup. Ia menjejaskan kira-kira 1 dalam 250 orang di dunia dan sangat boleh diurus setelah dikenal pasti.',
    ta: 'குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா (FH) என்பது மரபுவழி நிலை: மரபணு மாற்றம் கல்லீரல் LDL ("கெட்ட") கொலஸ்டிராலை சரியாக அகற்றுவதைத் தடுக்கிறது. எனவே LDL பிறப்பிலிருந்தே அதிகம், வாழ்க்கை முறையால் அல்ல. உலகில் சுமார் 250-இல் 1 பேரைப் பாதிக்கிறது, கண்டறிந்தால் நன்கு நிர்வகிக்கலாம்.',
  },
  inheritance_risk: {
    zh: 'FH属常染色体显性遗传，即每位一级亲属——父母、兄弟姐妹与子女——都有高达50%的机会携带相同变异。这正是级联筛查有效的原因：一个确诊能识别出整个家族分支。',
    ms: 'FH adalah autosomal dominan, bermakna setiap saudara peringkat pertama — ibu bapa, adik-beradik dan anak — mempunyai sehingga 50% peluang membawa varian yang sama. Itulah sebabnya saringan kaskad berkesan: satu diagnosis mengenal pasti seluruh cabang keluarga.',
    ta: 'FH ஆட்டோசோமல் டாமினன்ட், அதாவது ஒவ்வொரு முதல்-நிலை உறவினருக்கும் — பெற்றோர், சகோதரர்கள், குழந்தைகள் — அதே மாறுபாட்டைக் கொண்டிருக்க 50% வரை வாய்ப்பு உள்ளது. அதனால்தான் அடுக்கு பரிசோதனை பயனுள்ளது: ஒரு நோயறிதல் முழு குடும்பக் கிளையைக் கண்டறிகிறது.',
  },
  testing: {
    zh: '对大多数亲属而言，筛查就是在综合诊疗所做一次有津贴的血液检测，用时不到30分钟。若家族变异已知，基因评估中心可提供针对性基因检测。您可直接在本应用的"预约咨询"按钮完成预约。',
    ms: 'Bagi kebanyakan saudara, saringan ialah satu ujian darah bersubsidi di poliklinik dan mengambil masa kurang 30 minit. Jika varian keluarga anda sudah diketahui, ujian genetik sasaran mungkin ditawarkan di Pusat Penilaian Genomik. Anda boleh menempah terus daripada butang Tempah konsultasi.',
    ta: 'பெரும்பாலான உறவினர்களுக்கு, பரிசோதனை என்பது பாலிகிளினிக்கில் ஒரு மானிய ரத்தப் பரிசோதனை, 30 நிமிடங்களுக்கும் குறைவு. உங்கள் குடும்ப மாறுபாடு தெரிந்திருந்தால், இலக்கு மரபணு பரிசோதனை வழங்கப்படலாம். செயலியில் உள்ள முன்பதிவு பொத்தானில் நேரடியாக முன்பதிவு செய்யலாம்.',
  },
  treatment: {
    zh: 'FH以降脂药物治疗——通常是他汀类，有时联合依折麦布或更新型药物。治疗非常有效：及早开始可使心血管风险降回接近一般人群水平。您的医生会为您设定个人LDL目标值。',
    ms: 'FH dirawat dengan ubat penurun lipid — biasanya statin, kadangkala digabungkan dengan ezetimibe atau ubat lebih baharu. Rawatan sangat berkesan: dimulakan awal, ia membawa risiko kardiovaskular kembali ke tahap populasi umum. Doktor anda menetapkan sasaran LDL peribadi anda.',
    ta: 'FH லிப்பிட் குறைப்பு மருந்துகளால் சிகிச்சை அளிக்கப்படுகிறது — பொதுவாக ஸ்டேடின், சில நேரங்களில் எசெட்டிமைபுடன். சிகிச்சை மிகவும் பயனுள்ளது: முன்கூட்டியே தொடங்கினால் இதய ஆபத்தைப் பொது மக்கள் அளவுக்குக் கொண்டுவரும். உங்கள் மருத்துவர் தனிப்பட்ட LDL இலக்கை நிர்ணயிப்பார்.',
  },
  diet: {
    zh: '护心饮食与规律运动确实有帮助，但FH源于受体缺陷而非饮食，因此单靠生活方式通常无法把LDL降到目标值。请把饮食与运动视为药物的辅助，而非替代。',
    ms: 'Diet sihat jantung dan aktiviti fizikal memang membantu, tetapi FH disebabkan kecacatan reseptor bukan apa yang anda makan, jadi gaya hidup sahaja biasanya tidak dapat mencapai sasaran LDL. Anggap diet dan senaman sebagai pelengkap ubat, bukan pengganti.',
    ta: 'இதய-ஆரோக்கிய உணவும் வழக்கமான உடற்பயிற்சியும் உண்மையில் உதவும், ஆனால் FH ஏற்பி குறைபாட்டால் ஏற்படுகிறது, நீங்கள் உண்பதால் அல்ல. எனவே வாழ்க்கை முறை மட்டும் LDL இலக்கை அடைய முடியாது. உணவும் பயிற்சியும் மருந்துக்குப் பதிலாக அல்ல, அதனுடன் சேர்ந்து செயல்படுகின்றன.',
  },
  telling_family: {
    zh: '请从事实而非恐惧说起：FH是家族共有的特征，不是任何人的过错，及早发现便很容易治疗。务必把消息与一个具体的下一步一起传达——一次有津贴的血液检测。"与家人分享"页面提供经临床审核的信息，您可个性化后通过WhatsApp、短信或电邮发送。',
    ms: 'Mulakan dengan fakta bukan ketakutan: FH ialah ciri keluarga yang dikongsi, bukan salah sesiapa, dan sangat boleh dirawat apabila dikesan awal. Sertakan berita dengan satu langkah konkrit — satu ujian darah bersubsidi. Skrin Kongsi dengan keluarga memberi anda mesej yang disemak secara klinikal untuk diperibadikan dan dihantar melalui WhatsApp, SMS atau e-mel.',
    ta: 'பயத்தை அல்ல, உண்மையைக் கொண்டு தொடங்குங்கள்: FH ஒரு பொதுவான குடும்பப் பண்பு, யாருடைய தவறும் அல்ல, முன்கூட்டியே கண்டறிந்தால் நன்கு சிகிச்சை அளிக்கலாம். செய்தியுடன் ஒரு உறுதியான அடுத்த படியையும் இணைக்கவும் — ஒரு மானிய ரத்தப் பரிசோதனை. "குடும்பத்துடன் பகிர்" திரை மருத்துவர்களால் மதிப்பாய்வு செய்யப்பட்ட செய்தியை வழங்குகிறது.',
  },
  privacy: {
    zh: 'FH家庭连线只储存诊断状态，绝不储存完整基因报告。一切依据2012年个人数据保护法令与卫生部数据治理执行。您可在设置中分别控制通知追踪、聊天记录、预约数据与去识别化研究的同意开关，并可随时撤回。',
    ms: 'FH Family Connect menyimpan status diagnosis sahaja — bukan laporan genetik penuh anda. Semuanya dikendalikan di bawah PDPA 2012 dan tadbir urus data MOH. Anda mengawal togol persetujuan berperingkat untuk penjejakan pemberitahuan, sejarah sembang, data temu janji dan penyelidikan tanpa nama dalam Tetapan, dan boleh menariknya bila-bila masa.',
    ta: 'FH Family Connect நோயறிதல் நிலையை மட்டுமே சேமிக்கிறது — முழு மரபணு அறிக்கையை அல்ல. அனைத்தும் PDPA 2012 மற்றும் MOH தரவு நிர்வாகத்தின் கீழ். அறிவிப்புக் கண்காணிப்பு, அரட்டை வரலாறு, சந்திப்புத் தரவு, அடையாளமற்ற ஆய்வு ஆகியவற்றுக்கான ஒப்புதல்களை அமைப்புகளில் நீங்களே கட்டுப்படுத்தலாம்.',
  },
  feel_healthy: {
    zh: 'FH在造成损害之前通常完全没有症状，这正是它被称为"隐形风险"的原因。许多通过级联筛查确诊的人自觉完全健康、体能良好。判断依据是血液检测，而不是自我感觉。',
    ms: 'FH biasanya tiada gejala sama sekali sehingga kerosakan telah terkumpul, itulah sebabnya ia digambarkan sebagai risiko halimunan. Ramai yang didiagnosis melalui saringan kaskad berasa sepenuhnya sihat dan cergas. Ujian darah yang memberitahu anda, bukan perasaan anda.',
    ta: 'சேதம் ஏற்படும் வரை FH-க்கு பொதுவாக அறிகுறிகளே இல்லை, அதனால்தான் இது கண்ணுக்குத் தெரியாத ஆபத்து எனப்படுகிறது. அடுக்கு பரிசோதனை மூலம் கண்டறியப்பட்ட பலர் முழுமையாக நலமாக உணர்கிறார்கள். ரத்தப் பரிசோதனையே சொல்லும், உங்கள் உணர்வு அல்ல.',
  },
  cost: {
    zh: '通过国家FH基因检测计划的既定途径安排时，一级亲属的筛查享有津贴。通过本应用预约，会直接引导您到这些有津贴的综合诊疗所与基因评估中心时段。',
    ms: 'Saringan untuk saudara peringkat pertama disubsidi di bawah Program Ujian Genetik FH Kebangsaan Singapura apabila diatur melalui laluan program. Menempah melalui aplikasi ini membawa anda terus ke slot poliklinik dan Pusat Penilaian Genomik bersubsidi itu.',
    ta: 'திட்டப் பாதை வழியாக ஏற்பாடு செய்யப்படும்போது முதல்-நிலை உறவினர்களுக்கான பரிசோதனைக்கு சிங்கப்பூரின் தேசிய FH மரபணு பரிசோதனைத் திட்டத்தின் கீழ் மானியம் உண்டு. இந்தச் செயலி மூலம் முன்பதிவு செய்வது அந்த மானிய இடங்களுக்கு நேரடியாக அழைத்துச் செல்லும்.',
  },
  positive_result: {
    zh: '阳性结果是可以采取行动的消息，而不是坏消息。它意味着您能在损害发生前开始有效治疗，也意味着您自己的一级亲属可以接受筛查。应用会引导您完成咨询、治疗，并把信息传递给您这一分支的家人。',
    ms: 'Keputusan positif ialah berita yang boleh ditindaklanjuti, bukan berita buruk. Ia bermakna anda boleh memulakan rawatan berkesan sebelum kerosakan berlaku, dan saudara peringkat pertama anda boleh disaring. Aplikasi akan membimbing anda melalui kaunseling, rawatan dan berkongsi dengan cabang keluarga anda.',
    ta: 'நேர்மறை முடிவு நடவடிக்கை எடுக்கக்கூடிய செய்தி, கெட்ட செய்தி அல்ல. சேதம் ஏற்படும் முன் பயனுள்ள சிகிச்சையைத் தொடங்கலாம், உங்கள் உறவினர்களையும் பரிசோதிக்கலாம். ஆலோசனை, சிகிச்சை, குடும்பத்துடன் பகிர்வது வரை செயலி வழிகாட்டும்.',
  },
  negative_result: {
    zh: '针对已知家族变异的阴性结果表示您没有遗传到，也不会传给下一代。仍然鼓励您把信息继续传递给家族其他分支——您的阴性结果并不能排除其他分支的风险。',
    ms: 'Keputusan negatif bagi varian keluarga yang diketahui bermakna anda tidak mewarisinya dan tidak boleh menurunkannya. Anda masih digalakkan berkongsi maklumat lebih jauh dalam salasilah keluarga — keputusan negatif anda tidak menolak cabang lain.',
    ta: 'அறியப்பட்ட குடும்ப மாறுபாட்டுக்கு எதிர்மறை முடிவு என்றால் நீங்கள் அதைப் பெறவில்லை, கடத்தவும் மாட்டீர்கள். இருப்பினும் குடும்ப மரத்தில் மேலும் பகிர ஊக்குவிக்கப்படுகிறீர்கள் — உங்கள் எதிர்மறை முடிவு மற்ற கிளைகளை நிராகரிக்காது.',
  },
  counselling: {
    zh: '新保集团基因评估中心的遗传咨询师能帮助您解读结果、梳理哪些亲属有风险，并规划与家人的对话。您可在"历程"页面预约咨询。',
    ms: 'Kaunselor genetik di Pusat Penilaian Genomik SingHealth membantu anda mentafsir keputusan, memetakan saudara yang berisiko dan merancang perbualan dengan keluarga anda. Anda boleh menempah sesi kaunseling dari tab Perjalanan.',
    ta: 'SingHealth மரபணு மதிப்பீட்டு மையத்தில் உள்ள மரபணு ஆலோசகர்கள் முடிவுகளை விளக்க, ஆபத்தில் உள்ள உறவினர்களை வரையறுக்க, குடும்பத்துடனான உரையாடலைத் திட்டமிட உதவுவார்கள். பயணம் தாவலில் ஆலோசனையை முன்பதிவு செய்யலாம்.',
  },
};

/* ---------- milestone and service labels, stored as ui_strings keys ------- */

export const MILESTONE_STRINGS = {
  diagnosed:          { en: 'Diagnosed with FH', zh: '确诊FH', ms: 'Didiagnosis dengan FH', ta: 'FH கண்டறியப்பட்டது' },
  learned_fh:         { en: 'Learned about FH', zh: '了解FH', ms: 'Mempelajari tentang FH', ta: 'FH பற்றி அறிந்தது' },
  notified_family:    { en: 'Notified family', zh: '已通知家人', ms: 'Memaklumkan keluarga', ta: 'குடும்பத்திற்குத் தெரிவிக்கப்பட்டது' },
  counselling:        { en: 'Genetic counselling appointment', zh: '遗传咨询预约', ms: 'Temu janji kaunseling genetik', ta: 'மரபணு ஆலோசனை சந்திப்பு' },
  results:            { en: 'Receive genetic test results', zh: '领取基因检测结果', ms: 'Menerima keputusan ujian genetik', ta: 'மரபணு பரிசோதனை முடிவுகளைப் பெறுதல்' },
  treatment:          { en: 'Start or adjust treatment', zh: '开始或调整治疗', ms: 'Mula atau sesuaikan rawatan', ta: 'சிகிச்சையைத் தொடங்குதல் அல்லது சரிசெய்தல்' },
  monitoring:         { en: 'Ongoing monitoring', zh: '持续监测', ms: 'Pemantauan berterusan', ta: 'தொடர் கண்காணிப்பு' },
  alert_received:     { en: 'Received a family health alert', zh: '收到家庭健康提醒', ms: 'Menerima makluman kesihatan keluarga', ta: 'குடும்ப சுகாதார எச்சரிக்கை பெறப்பட்டது' },
  learned_risk:       { en: 'Understood your risk', zh: '了解自身风险', ms: 'Memahami risiko anda', ta: 'உங்கள் ஆபத்தைப் புரிந்துகொண்டது' },
  booked_screening:   { en: 'Booked a screening consultation', zh: '已预约筛查咨询', ms: 'Menempah konsultasi saringan', ta: 'பரிசோதனை ஆலோசனை முன்பதிவு' },
  attended_screening: { en: 'Attended screening', zh: '已完成筛查', ms: 'Menghadiri saringan', ta: 'பரிசோதனையில் கலந்துகொண்டது' },
  received_results:   { en: 'Received your results', zh: '已收到结果', ms: 'Menerima keputusan anda', ta: 'உங்கள் முடிவுகளைப் பெற்றது' },
  shared_onward:      { en: 'Shared with your own family', zh: '已与自己的家人分享', ms: 'Berkongsi dengan keluarga anda', ta: 'உங்கள் குடும்பத்துடன் பகிரப்பட்டது' },
};

/* --------- consent purposes, stored as ui_strings keys ------------------- */

export const CONSENT_STRINGS = {
  'core_account.label': { en: 'Account & identity', zh: '账户与身份', ms: 'Akaun & identiti', ta: 'கணக்கு & அடையாளம்' },
  'core_account.desc': { en: 'Use my Singpass-verified name and contact details to run my FH Family Connect account.', zh: '使用我经Singpass验证的姓名与联络资料来运行我的FH家庭连线账户。', ms: 'Guna nama dan butiran hubungan saya yang disahkan Singpass untuk menjalankan akaun FH Family Connect saya.', ta: 'எனது Singpass சரிபார்க்கப்பட்ட பெயர் மற்றும் தொடர்பு விவரங்களை எனது கணக்கை இயக்கப் பயன்படுத்தவும்.' },
  'notification_tracking.label': { en: 'Family notification tracking', zh: '家人通知追踪', ms: 'Penjejakan pemberitahuan keluarga', ta: 'குடும்ப அறிவிப்புக் கண்காணிப்பு' },
  'notification_tracking.desc': { en: 'Record when the secure links I send are opened and whether a relative books, so I can see who still needs a nudge.', zh: '记录我发送的安全链接何时被开启，以及家人是否预约，让我知道还有谁需要提醒。', ms: 'Rekod bila pautan selamat yang saya hantar dibuka dan sama ada saudara menempah, supaya saya nampak siapa masih perlu diingatkan.', ta: 'நான் அனுப்பும் பாதுகாப்பான இணைப்புகள் எப்போது திறக்கப்படுகின்றன, உறவினர் முன்பதிவு செய்கிறாரா என்பதைப் பதிவு செய்யவும்.' },
  'ai_chat_logging.label': { en: 'FH Guide Assistant chat history', zh: 'FH健康助理聊天记录', ms: 'Sejarah sembang Pembantu Panduan FH', ta: 'FH வழிகாட்டி உதவியாளர் அரட்டை வரலாறு' },
  'ai_chat_logging.desc': { en: 'Save my chat history so I can return to previous answers. Turning this off keeps the assistant usable but stores nothing.', zh: '储存我的聊天记录，方便日后查看先前的回答。关闭后助理仍可使用，但不会储存任何内容。', ms: 'Simpan sejarah sembang saya supaya saya boleh kembali kepada jawapan terdahulu. Mematikannya mengekalkan pembantu tetapi tidak menyimpan apa-apa.', ta: 'முந்தைய பதில்களுக்குத் திரும்ப எனது அரட்டை வரலாற்றைச் சேமிக்கவும். இதை அணைத்தால் உதவியாளர் இயங்கும், ஆனால் எதுவும் சேமிக்கப்படாது.' },
  'appointment_data.label': { en: 'Appointment data', zh: '预约资料', ms: 'Data temu janji', ta: 'சந்திப்புத் தரவு' },
  'appointment_data.desc': { en: 'Share my booking details with the polyclinic or genetic centre so the appointment can be confirmed.', zh: '与综合诊疗所或基因中心分享我的预约详情，以便确认预约。', ms: 'Kongsi butiran tempahan saya dengan poliklinik atau pusat genetik supaya temu janji dapat disahkan.', ta: 'சந்திப்பை உறுதிப்படுத்த எனது முன்பதிவு விவரங்களை பாலிகிளினிக் அல்லது மரபணு மையத்துடன் பகிரவும்.' },
  'research_deidentified.label': { en: 'De-identified programme research', zh: '去识别化项目研究', ms: 'Penyelidikan program tanpa nama', ta: 'அடையாளமற்ற திட்ட ஆய்வு' },
  'research_deidentified.desc': { en: 'Include my questionnaire answers, stripped of anything identifying me, in MOH programme evaluation.', zh: '将我的问卷答案（已移除任何可识别我的资料）纳入卫生部的项目评估。', ms: 'Sertakan jawapan soal selidik saya, tanpa apa-apa yang mengenal pasti saya, dalam penilaian program MOH.', ta: 'என்னை அடையாளம் காணும் எதுவும் இல்லாமல், எனது கேள்வித்தாள் பதில்களை MOH திட்ட மதிப்பீட்டில் சேர்க்கவும்.' },
};

/* --------- education stat labels, stored as ui_strings keys -------------- */

export const STAT_STRINGS = {
  'people_carry': { en: 'People carry the FH gene globally', zh: '全球FH基因携带率', ms: 'Orang membawa gen FH di seluruh dunia', ta: 'உலகளவில் FH மரபணு உள்ளவர்கள்' },
  'close_relatives': { en: 'Chance close relatives are also at risk', zh: '近亲同样面临风险的概率', ms: 'Kemungkinan saudara terdekat juga berisiko', ta: 'நெருங்கிய உறவினர்களும் ஆபத்தில் இருக்கும் வாய்ப்பு' },
};

export const SERVICE_STRINGS = {
  genetic_counselling: { en: 'Genetic counselling session', zh: '遗传咨询咨商', ms: 'Sesi kaunseling genetik', ta: 'மரபணு ஆலோசனை அமர்வு' },
  cascade_screening:   { en: 'Cascade screening blood test', zh: '级联筛查血液检测', ms: 'Ujian darah saringan kaskad', ta: 'அடுக்கு பரிசோதனை ரத்தப் பரிசோதனை' },
  lipid_review:        { en: 'Lipid specialist review', zh: '血脂专科复诊', ms: 'Semakan pakar lipid', ta: 'லிப்பிட் நிபுணர் மதிப்பாய்வு' },
  gp_consult:          { en: 'Polyclinic GP consultation', zh: '综合诊疗所全科咨询', ms: 'Konsultasi GP poliklinik', ta: 'பாலிகிளினிக் மருத்துவர் ஆலோசனை' },
};
