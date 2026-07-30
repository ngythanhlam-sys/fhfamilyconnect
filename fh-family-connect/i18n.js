/**
 * Multilingual content — English, Mandarin, Malay, Tamil.
 *
 * Singapore's four official languages. UI_STRINGS covers interface chrome;
 * CONTENT_* cover the database-driven clinical content. Anything not
 * translated falls back to English, and the coverage percentage is reported
 * on the clinician dashboard so gaps are visible rather than hidden.
 */

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'zh', label: 'Mandarin', native: '华语' },
  { code: 'ms', label: 'Malay', native: 'Bahasa Melayu' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
];

/* ---------------------------------------------------------- UI strings -- */

export const UI_STRINGS = {
  'nav.home':        { en: 'Home',      zh: '主页',   ms: 'Utama',    ta: 'முகப்பு' },
  'nav.family':      { en: 'Family',    zh: '家人',   ms: 'Keluarga', ta: 'குடும்பம்' },
  'nav.journey':     { en: 'Journey',   zh: '历程',   ms: 'Perjalanan', ta: 'பயணம்' },
  'nav.settings':    { en: 'Settings',  zh: '设置',   ms: 'Tetapan',  ta: 'அமைப்புகள்' },
  'nav.about':       { en: 'About FH',  zh: '认识FH', ms: 'Tentang FH', ta: 'FH பற்றி' },
  'nav.dashboard':   { en: 'Dashboard', zh: '仪表板', ms: 'Papan Pemuka', ta: 'கட்டுப்பாட்டகம்' },
  'nav.patients':    { en: 'Patients',  zh: '患者',   ms: 'Pesakit',  ta: 'நோயாளிகள்' },
  'nav.cascade':     { en: 'Cascade',   zh: '级联',   ms: 'Kaskad',   ta: 'அடுக்கு' },
  'nav.worklist':    { en: 'Worklist',  zh: '工作清单', ms: 'Senarai Kerja', ta: 'பணிப்பட்டியல்' },

  'login.title':     { en: 'FH Family Connect', zh: 'FH家庭连线', ms: 'FH Family Connect', ta: 'FH குடும்ப இணைப்பு' },
  'login.subtitle':  { en: 'Digital cascade screening within HealthHub', zh: '在HealthHub内的数码级联筛查', ms: 'Saringan kaskad digital dalam HealthHub', ta: 'HealthHub-இல் டிஜிட்டல் அடுக்கு பரிசோதனை' },
  'login.signin':    { en: 'Sign in with Singpass', zh: '使用Singpass登录', ms: 'Log masuk dengan Singpass', ta: 'Singpass மூலம் உள்நுழைக' },
  'login.email':     { en: 'Email',     zh: '电子邮件', ms: 'E-mel',    ta: 'மின்னஞ்சல்' },
  'login.password':  { en: 'Password',  zh: '密码',   ms: 'Kata laluan', ta: 'கடவுச்சொல்' },
  'login.submit':    { en: 'Log in',    zh: '登录',   ms: 'Log masuk', ta: 'உள்நுழைக' },

  'home.welcome':    { en: 'welcome back!', zh: '欢迎回来！', ms: 'selamat kembali!', ta: 'மீண்டும் வருக!' },
  'home.concierge':  { en: 'Health concierge', zh: '健康管家', ms: 'Konsierj kesihatan', ta: 'சுகாதார உதவியாளர்' },
  'home.condition':  { en: 'A genetic condition', zh: '一种遗传疾病', ms: 'Keadaan genetik', ta: 'ஒரு மரபணு நிலை' },
  'home.condition_body': { en: 'FH travels through bloodlines. Identifying it early protects those you love.', zh: 'FH通过血缘遗传。及早发现能保护您所爱的人。', ms: 'FH diwarisi melalui keturunan. Mengenal pastinya awal melindungi orang tersayang.', ta: 'FH ரத்த வழியில் பரவுகிறது. முன்கூட்டியே கண்டறிவது உங்கள் அன்புக்குரியவர்களைப் பாதுகாக்கும்.' },
  'home.pathway':    { en: 'Pathway actions', zh: '护理路径', ms: 'Tindakan laluan', ta: 'பராமரிப்பு நடவடிக்கைகள்' },
  'home.share':      { en: 'Share with my family', zh: '与家人分享', ms: 'Kongsi dengan keluarga', ta: 'என் குடும்பத்துடன் பகிர்' },
  'home.conversations': { en: 'Starting conversations & family support', zh: '开启对话与家庭支持', ms: 'Memulakan perbualan & sokongan keluarga', ta: 'உரையாடலைத் தொடங்குதல் & குடும்ப ஆதரவு' },
  'home.learn':      { en: 'Learn about FH', zh: '了解FH', ms: 'Ketahui tentang FH', ta: 'FH பற்றி அறிக' },
  'home.next_steps': { en: 'See my next steps', zh: '查看下一步', ms: 'Lihat langkah seterusnya', ta: 'அடுத்த படிகளைப் பார்' },
  'home.summary':    { en: 'Your FH summary', zh: '您的FH摘要', ms: 'Ringkasan FH anda', ta: 'உங்கள் FH சுருக்கம்' },
  'home.cascade_progress': { en: 'Family cascade progress', zh: '家庭级联进度', ms: 'Kemajuan kaskad keluarga', ta: 'குடும்ப அடுக்கு முன்னேற்றம்' },
  'home.open_family': { en: 'Open my family list', zh: '打开家人名单', ms: 'Buka senarai keluarga', ta: 'என் குடும்பப் பட்டியலைத் திற' },

  'relative.risk_title': { en: 'You may be at risk of Familial Hypercholesterolaemia (FH)', zh: '您可能有家族性高胆固醇血症（FH）的风险', ms: 'Anda mungkin berisiko Hiperkolesterolemia Keluarga (FH)', ta: 'உங்களுக்கு குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா (FH) அபாயம் இருக்கலாம்' },
  'relative.risk_label': { en: 'Close relatives may carry FH', zh: '近亲可能携带FH基因', ms: 'Saudara terdekat mungkin membawa FH', ta: 'நெருங்கிய உறவினர்கள் FH ஐக் கொண்டிருக்கலாம்' },
  'relative.book_today': { en: 'Book a consultation today', zh: '今天预约咨询', ms: 'Tempah konsultasi hari ini', ta: 'இன்றே ஆலோசனையை முன்பதிவு செய்க' },

  'family.mine':     { en: 'My relatives', zh: '我的家人', ms: 'Saudara saya', ta: 'என் உறவினர்கள்' },
  'family.add':      { en: 'Add a relative', zh: '添加家人', ms: 'Tambah saudara', ta: 'உறவினரைச் சேர்' },
  'family.notify':   { en: 'Notify now', zh: '立即通知', ms: 'Maklum sekarang', ta: 'இப்போது தெரிவி' },
  'family.resend':   { en: 'Resend',   zh: '重新发送', ms: 'Hantar semula', ta: 'மீண்டும் அனுப்பு' },
  'family.remind':   { en: 'Send reminder', zh: '发送提醒', ms: 'Hantar peringatan', ta: 'நினைவூட்டல் அனுப்பு' },
  'family.tree':     { en: 'Family tree', zh: '家族树', ms: 'Salasilah keluarga', ta: 'குடும்ப மரம்' },

  'share.title':     { en: 'Notify your family', zh: '通知您的家人', ms: 'Maklumkan keluarga anda', ta: 'உங்கள் குடும்பத்திற்குத் தெரிவிக்கவும்' },
  'share.who':       { en: 'Who are you notifying?', zh: '您要通知谁？', ms: 'Siapa yang anda maklumkan?', ta: 'யாருக்குத் தெரிவிக்கிறீர்கள்?' },
  'share.message':   { en: 'Your message', zh: '您的信息', ms: 'Mesej anda', ta: 'உங்கள் செய்தி' },
  'share.personalise': { en: 'Personalise your message', zh: '个性化您的信息', ms: 'Peribadikan mesej anda', ta: 'உங்கள் செய்தியைத் தனிப்பயனாக்குங்கள்' },
  'share.method':    { en: 'Select method to send instantly', zh: '选择即时发送方式', ms: 'Pilih kaedah hantaran segera', ta: 'உடனடியாக அனுப்பும் முறையைத் தேர்ந்தெடுக்கவும்' },
  'share.send':      { en: 'Send secure cascade link', zh: '发送安全级联链接', ms: 'Hantar pautan kaskad selamat', ta: 'பாதுகாப்பான அடுக்கு இணைப்பை அனுப்பு' },

  'journey.title':   { en: 'Your FH journey', zh: '您的FH历程', ms: 'Perjalanan FH anda', ta: 'உங்கள் FH பயணம்' },
  'journey.timeline': { en: 'Milestone timeline', zh: '里程碑时间线', ms: 'Garis masa pencapaian', ta: 'மைல்கல் காலவரிசை' },
  'journey.next':    { en: 'Next up', zh: '接下来', ms: 'Seterusnya', ta: 'அடுத்தது' },

  'booking.title':   { en: 'Book a consultation', zh: '预约咨询', ms: 'Tempah konsultasi', ta: 'ஆலோசனையை முன்பதிவு செய்' },
  'booking.service': { en: 'Choose a service', zh: '选择服务', ms: 'Pilih perkhidmatan', ta: 'சேவையைத் தேர்ந்தெடுக்கவும்' },
  'booking.slots':   { en: 'Available appointments', zh: '可预约时段', ms: 'Temu janji tersedia', ta: 'கிடைக்கும் சந்திப்புகள்' },
  'booking.subsidised': { en: 'Subsidised', zh: '有津贴', ms: 'Bersubsidi', ta: 'மானியம்' },

  'settings.consent': { en: 'Consent & data privacy', zh: '同意与数据隐私', ms: 'Persetujuan & privasi data', ta: 'ஒப்புதல் & தரவு தனியுரிமை' },
  'settings.language': { en: 'Language', zh: '语言', ms: 'Bahasa', ta: 'மொழி' },
  'settings.logout': { en: 'Log out', zh: '登出', ms: 'Log keluar', ta: 'வெளியேறு' },

  'risk.title':      { en: 'FH risk assessment', zh: 'FH风险评估', ms: 'Penilaian risiko FH', ta: 'FH ஆபத்து மதிப்பீடு' },
  'risk.score':      { en: 'Dutch Lipid Clinic Network score', zh: '荷兰血脂诊所网络评分', ms: 'Skor Dutch Lipid Clinic Network', ta: 'டச்சு லிப்பிட் கிளினிக் நெட்வொர்க் மதிப்பெண்' },
  'risk.eligible':   { en: 'Eligible for subsidised genetic testing', zh: '符合津贴基因检测资格', ms: 'Layak untuk ujian genetik bersubsidi', ta: 'மானிய மரபணு பரிசோதனைக்குத் தகுதி' },

  'pedigree.carrier': { en: 'Confirmed FH', zh: '确诊FH', ms: 'FH disahkan', ta: 'FH உறுதி' },
  'pedigree.cleared': { en: 'Tested negative', zh: '检测阴性', ms: 'Ujian negatif', ta: 'எதிர்மறை பரிசோதனை' },
  'pedigree.untested': { en: 'Not yet tested', zh: '尚未检测', ms: 'Belum diuji', ta: 'இன்னும் பரிசோதிக்கப்படவில்லை' },

  'common.close':    { en: 'Close',   zh: '关闭', ms: 'Tutup',  ta: 'மூடு' },
  'common.back':     { en: 'Back',    zh: '返回', ms: 'Kembali', ta: 'பின்' },
  'common.loading':  { en: 'Loading', zh: '加载中', ms: 'Memuatkan', ta: 'ஏற்றுகிறது' },

  /* ---- sign up ---- */
  'signup.link':     { en: 'Create an account', zh: '创建账户', ms: 'Buat akaun', ta: 'கணக்கை உருவாக்கு' },
  'signup.title':    { en: 'Create your account', zh: '创建您的账户', ms: 'Buat akaun anda', ta: 'உங்கள் கணக்கை உருவாக்குங்கள்' },
  'signup.intro':    { en: 'Verify with your NRIC or FIN. Your name and contact details would normally be pulled from MyInfo.', zh: '使用您的身份证或工作准证号码验证。您的姓名与联络资料通常会从MyInfo自动获取。', ms: 'Sahkan dengan NRIC atau FIN anda. Nama dan butiran hubungan anda biasanya diambil daripada MyInfo.', ta: 'உங்கள் NRIC அல்லது FIN மூலம் சரிபார்க்கவும். உங்கள் பெயரும் தொடர்பு விவரங்களும் பொதுவாக MyInfo-இலிருந்து பெறப்படும்.' },
  'signup.role':     { en: 'Which describes you?', zh: '哪一项符合您的情况？', ms: 'Yang mana menggambarkan anda?', ta: 'உங்களை எது விவரிக்கிறது?' },
  'signup.role_patient': { en: 'I have been diagnosed with FH', zh: '我已被诊断患有FH', ms: 'Saya telah didiagnosis dengan FH', ta: 'எனக்கு FH கண்டறியப்பட்டுள்ளது' },
  'signup.role_patient_sub': { en: 'You will be able to notify your relatives and track your care.', zh: '您将能通知家人并追踪您的护理进度。', ms: 'Anda boleh memaklumkan saudara dan menjejaki penjagaan anda.', ta: 'உங்கள் உறவினர்களுக்குத் தெரிவித்து உங்கள் பராமரிப்பைக் கண்காணிக்கலாம்.' },
  'signup.role_relative': { en: 'A relative of mine has FH', zh: '我的亲属患有FH', ms: 'Saudara saya mempunyai FH', ta: 'என் உறவினருக்கு FH உள்ளது' },
  'signup.role_relative_sub': { en: 'You will see your risk and can book a subsidised screening.', zh: '您将了解自身风险，并可预约有津贴的筛查。', ms: 'Anda akan melihat risiko anda dan boleh menempah saringan bersubsidi.', ta: 'உங்கள் ஆபத்தைப் பார்த்து மானியப் பரிசோதனையை முன்பதிவு செய்யலாம்.' },
  'signup.name':     { en: 'Full name', zh: '全名', ms: 'Nama penuh', ta: 'முழுப் பெயர்' },
  'signup.nric':     { en: 'NRIC / FIN', zh: '身份证/工作准证号码', ms: 'NRIC / FIN', ta: 'NRIC / FIN' },
  'signup.phone':    { en: 'Mobile', zh: '手机号码', ms: 'Telefon bimbit', ta: 'கைபேசி' },
  'signup.password': { en: 'Create a password (at least 8 characters)', zh: '设置密码（至少8个字符）', ms: 'Cipta kata laluan (sekurang-kurangnya 8 aksara)', ta: 'கடவுச்சொல்லை உருவாக்குக (குறைந்தது 8 எழுத்துகள்)' },
  'signup.consent':  { en: 'Granular consent', zh: '分项同意', ms: 'Persetujuan berperingkat', ta: 'விரிவான ஒப்புதல்' },
  'signup.consent_intro': { en: 'Choose exactly what you agree to. You can change any of these later in Settings.', zh: '请选择您同意的项目。日后可在设置中随时更改。', ms: 'Pilih dengan tepat apa yang anda setujui. Anda boleh mengubahnya kemudian dalam Tetapan.', ta: 'நீங்கள் எதற்கு ஒப்புக்கொள்கிறீர்கள் என்பதைத் தேர்ந்தெடுக்கவும். பின்னர் அமைப்புகளில் மாற்றலாம்.' },
  'signup.submit':   { en: 'Verify & create account', zh: '验证并创建账户', ms: 'Sahkan & buat akaun', ta: 'சரிபார்த்து கணக்கை உருவாக்கு' },
  'signup.have':     { en: 'Already have an account? Log in', zh: '已有账户？立即登录', ms: 'Sudah ada akaun? Log masuk', ta: 'ஏற்கனவே கணக்கு உள்ளதா? உள்நுழைக' },

  /* ---- home ---- */
  'home.concierge_sub': { en: 'Your attentive health concierge: present, at your fingertips.', zh: '您贴心的健康管家：随时随地为您服务。', ms: 'Konsierj kesihatan anda: sentiasa di hujung jari.', ta: 'உங்கள் கவனமான சுகாதார உதவியாளர்: எப்போதும் உங்கள் விரல் நுனியில்.' },
  'home.action_needed': { en: 'Action needed', zh: '需要处理', ms: 'Tindakan diperlukan', ta: 'நடவடிக்கை தேவை' },
  'home.view_alerts': { en: 'View all alerts', zh: '查看所有提醒', ms: 'Lihat semua makluman', ta: 'அனைத்து அறிவிப்புகளையும் பார்' },
  'home.next_step': { en: 'Your next step', zh: '您的下一步', ms: 'Langkah anda seterusnya', ta: 'உங்கள் அடுத்த படி' },
  'home.notified_of': { en: 'relatives notified', zh: '位家人已通知', ms: 'saudara dimaklumkan', ta: 'உறவினர்களுக்குத் தெரிவிக்கப்பட்டது' },
  'home.booked':     { en: 'booked', zh: '已预约', ms: 'ditempah', ta: 'முன்பதிவு' },
  'home.concerns':   { en: 'My Concerns Assessment', zh: '我的顾虑评估', ms: 'Penilaian Kebimbangan Saya', ta: 'எனது கவலைகள் மதிப்பீடு' },
  'home.concerns_cta': { en: 'Start the 1-minute check-in', zh: '开始1分钟自查', ms: 'Mulakan daftar masuk 1 minit', ta: '1-நிமிட சரிபார்ப்பைத் தொடங்கு' },
  'home.concerns_retake': { en: 'Retake the check-in', zh: '重新评估', ms: 'Ulang penilaian', ta: 'மீண்டும் மதிப்பிடு' },
  'home.appointments': { en: 'Your appointments', zh: '您的预约', ms: 'Temu janji anda', ta: 'உங்கள் சந்திப்புகள்' },
  'home.book_another': { en: 'Book another appointment', zh: '再预约一次', ms: 'Tempah temu janji lain', ta: 'மற்றொரு சந்திப்பை முன்பதிவு செய்' },
  'home.risk_cta':   { en: 'Open the risk calculator', zh: '打开风险计算器', ms: 'Buka kalkulator risiko', ta: 'ஆபத்து கணிப்பானைத் திற' },
  'home.why_matters': { en: 'Why this matters', zh: '为何重要', ms: 'Mengapa ini penting', ta: 'இது ஏன் முக்கியம்' },

  /* ---- relative ---- */
  'relative.alert':  { en: 'Health alert', zh: '健康提醒', ms: 'Makluman kesihatan', ta: 'சுகாதார எச்சரிக்கை' },
  'relative.shared': { en: 'has shared important health information with you.', zh: '与您分享了重要的健康信息。', ms: 'telah berkongsi maklumat kesihatan penting dengan anda.', ta: 'உங்களுடன் முக்கியமான சுகாதாரத் தகவலைப் பகிர்ந்துள்ளார்.' },
  'relative.checkin': { en: 'Screening Concern Check-in', zh: '筛查顾虑自查', ms: 'Daftar Masuk Kebimbangan Saringan', ta: 'பரிசோதனை கவலை சரிபார்ப்பு' },

  /* ---- family ---- */
  'family.none':     { en: 'No relatives added yet. Add your parents, siblings and children below — each has a 1-in-2 chance of carrying the same variant.', zh: '尚未添加家人。请在下方添加您的父母、兄弟姐妹与子女——每人都有二分之一的机会携带相同基因变异。', ms: 'Belum ada saudara ditambah. Tambah ibu bapa, adik-beradik dan anak anda di bawah — setiap seorang mempunyai peluang 1 dalam 2 membawa varian yang sama.', ta: 'இன்னும் உறவினர்கள் சேர்க்கப்படவில்லை. உங்கள் பெற்றோர், சகோதரர்கள், குழந்தைகளைக் கீழே சேர்க்கவும் — ஒவ்வொருவருக்கும் 2-இல் 1 வாய்ப்பு உள்ளது.' },
  'family.not_notified': { en: 'Not notified', zh: '未通知', ms: 'Belum dimaklumkan', ta: 'தெரிவிக்கப்படவில்லை' },
  'family.preview':  { en: 'Preview link', zh: '预览链接', ms: 'Pratonton pautan', ta: 'இணைப்பை முன்னோட்டமிடு' },
  'family.remove':   { en: 'Remove', zh: '移除', ms: 'Buang', ta: 'நீக்கு' },
  'family.add_cta':  { en: 'Add to my family list', zh: '加入我的家人名单', ms: 'Tambah ke senarai keluarga', ta: 'என் குடும்பப் பட்டியலில் சேர்' },
  'family.relationship': { en: 'Relationship', zh: '关系', ms: 'Hubungan', ta: 'உறவு' },
  'family.parent':   { en: 'Parent', zh: '父母', ms: 'Ibu bapa', ta: 'பெற்றோர்' },
  'family.sibling':  { en: 'Sibling', zh: '兄弟姐妹', ms: 'Adik-beradik', ta: 'உடன்பிறந்தவர்' },
  'family.child':    { en: 'Child', zh: '子女', ms: 'Anak', ta: 'குழந்தை' },
  'family.other':    { en: 'Other relative', zh: '其他亲属', ms: 'Saudara lain', ta: 'மற்ற உறவினர்' },
  'family.unsure':   { en: 'Not sure what to say?', zh: '不知该如何开口？', ms: 'Tidak pasti apa nak cakap?', ta: 'என்ன சொல்வதென்று தெரியவில்லையா?' },

  /* ---- journey / booking ---- */
  'journey.track':   { en: 'Track your milestone health steps', zh: '追踪您的健康里程碑', ms: 'Jejaki langkah kesihatan penting anda', ta: 'உங்கள் மைல்கல் சுகாதார படிகளைக் கண்காணிக்கவும்' },
  'journey.book_now': { en: 'Book now', zh: '立即预约', ms: 'Tempah sekarang', ta: 'இப்போதே முன்பதிவு' },
  'journey.mark_done': { en: 'Mark as done', zh: '标记为完成', ms: 'Tanda selesai', ta: 'முடிந்ததாகக் குறி' },
  'journey.guide':   { en: 'FH management guide', zh: 'FH管理指南', ms: 'Panduan pengurusan FH', ta: 'FH மேலாண்மை வழிகாட்டி' },
  'booking.confirmed': { en: 'Appointment confirmed', zh: '预约已确认', ms: 'Temu janji disahkan', ta: 'சந்திப்பு உறுதிசெய்யப்பட்டது' },
  'booking.none':    { en: 'No open slots for this service right now.', zh: '此服务目前没有可预约时段。', ms: 'Tiada slot kosong untuk perkhidmatan ini buat masa ini.', ta: 'இந்த சேவைக்கு தற்போது இடங்கள் இல்லை.' },
  'common.cancel':   { en: 'Cancel', zh: '取消', ms: 'Batal', ta: 'ரத்து' },

  /* ---- education / assistant ---- */
  'edu.portal':      { en: 'Clinical insight portal', zh: '临床资讯平台', ms: 'Portal wawasan klinikal', ta: 'மருத்துவ நுண்ணறிவு போர்டல்' },
  'edu.faq':         { en: 'Frequently asked questions', zh: '常见问题', ms: 'Soalan lazim', ta: 'அடிக்கடி கேட்கப்படும் கேள்விகள்' },
  'edu.learn_more':  { en: 'Learn about FH & treatment', zh: '了解FH与治疗', ms: 'Ketahui tentang FH & rawatan', ta: 'FH மற்றும் சிகிச்சை பற்றி அறிக' },
  'chat.title':      { en: 'FH Guide Assistant', zh: 'FH健康助理', ms: 'Pembantu Panduan FH', ta: 'FH வழிகாட்டி உதவியாளர்' },
  'chat.sub':        { en: 'Ask clinical or screening questions', zh: '询问临床或筛查问题', ms: 'Tanya soalan klinikal atau saringan', ta: 'மருத்துவ அல்லது பரிசோதனை கேள்விகளைக் கேளுங்கள்' },
  'chat.placeholder': { en: 'Ask me anything about FH…', zh: '询问任何关于FH的问题…', ms: 'Tanya apa sahaja tentang FH…', ta: 'FH பற்றி எதையும் கேளுங்கள்…' },
  'chat.open':       { en: 'Open the assistant', zh: '打开助理', ms: 'Buka pembantu', ta: 'உதவியாளரைத் திற' },

  /* ---- settings ---- */
  'settings.about':  { en: 'About', zh: '关于', ms: 'Tentang', ta: 'பற்றி' },
  'settings.verified': { en: 'Singpass verified', zh: 'Singpass已验证', ms: 'Disahkan Singpass', ta: 'Singpass சரிபார்க்கப்பட்டது' },
  'settings.required': { en: 'required', zh: '必需', ms: 'diperlukan', ta: 'தேவை' },
  'settings.lang_note': { en: "Singapore's four official languages. Clinical content that has not been translated yet falls back to English.", zh: '新加坡的四种官方语言。尚未翻译的临床内容将显示英文。', ms: 'Empat bahasa rasmi Singapura. Kandungan klinikal yang belum diterjemah akan kembali ke bahasa Inggeris.', ta: 'சிங்கப்பூரின் நான்கு அரசு மொழிகள். மொழிபெயர்க்கப்படாத மருத்துவ உள்ளடக்கம் ஆங்கிலத்தில் காட்டப்படும்.' },

  /* ---- login / settings copy that was still hard-coded ---- */
  'login.simulates': { en: 'Simulates Singpass / MyInfo verification. Your name, contact details and address are pulled from your health record.', zh: '模拟Singpass / MyInfo验证。您的姓名、联络资料与地址皆取自您的健康记录。', ms: 'Mensimulasikan pengesahan Singpass / MyInfo. Nama, butiran hubungan dan alamat anda diambil daripada rekod kesihatan anda.', ta: 'Singpass / MyInfo சரிபார்ப்பை உருவகப்படுத்துகிறது. உங்கள் பெயர், தொடர்பு விவரங்கள், முகவரி ஆகியவை உங்கள் சுகாதாரப் பதிவிலிருந்து பெறப்படுகின்றன.' },
  'settings.assistant': { en: 'FH Guide Assistant', zh: 'FH健康助理', ms: 'Pembantu Panduan FH', ta: 'FH வழிகாட்டி உதவியாளர்' },
  'settings.msgs_stored': { en: 'messages stored. Turning off chat history above stops any new logging.', zh: '条消息已储存。关闭上方的聊天记录后将不再记录。', ms: 'mesej disimpan. Mematikan sejarah sembang di atas menghentikan sebarang pengelogan baharu.', ta: 'செய்திகள் சேமிக்கப்பட்டுள்ளன. மேலே உள்ள அரட்டை வரலாற்றை அணைத்தால் புதிய பதிவு நிற்கும்.' },
  'settings.no_logging': { en: 'Chat history logging is off. The assistant still works — nothing is stored.', zh: '聊天记录功能已关闭。助理仍可使用，但不会储存任何内容。', ms: 'Pengelogan sejarah sembang dimatikan. Pembantu masih berfungsi — tiada apa yang disimpan.', ta: 'அரட்டை வரலாறு பதிவு அணைக்கப்பட்டுள்ளது. உதவியாளர் இயங்கும் — எதுவும் சேமிக்கப்படாது.' },
  'settings.delete_chat': { en: 'Delete my chat history', zh: '删除我的聊天记录', ms: 'Padam sejarah sembang saya', ta: 'என் அரட்டை வரலாற்றை நீக்கு' },
  'settings.help': { en: 'Help', zh: '帮助', ms: 'Bantuan', ta: 'உதவி' },
  'settings.help_note': { en: 'Questions the app cannot answer should go to a person. The directory below has the Ministry of Health, HPB HealthLine and every polyclinic cluster.', zh: '应用无法解答的问题请联络真人。以下目录包含卫生部、保健促进局热线与所有综合诊疗所集团。', ms: 'Soalan yang tidak dapat dijawab aplikasi harus dirujuk kepada seseorang. Direktori di bawah mengandungi Kementerian Kesihatan, HPB HealthLine dan setiap kluster poliklinik.', ta: 'செயலி பதிலளிக்க முடியாத கேள்விகளை ஒரு நபரிடம் கேளுங்கள். கீழே சுகாதார அமைச்சு, HPB HealthLine மற்றும் அனைத்து பாலிகிளினிக் கூட்டங்களும் உள்ளன.' },
  'settings.contact': { en: 'Contact us', zh: '联络我们', ms: 'Hubungi kami', ta: 'எங்களைத் தொடர்பு கொள்ளுங்கள்' },
  'settings.compliance': { en: 'Built to comply with PDPA 2012, the MOH Code of Practice on Clinical Genetic Testing (2018), the Healthcare Services Act, the Health Information Bill 2026, GovTech Digital Service Standards and the Cybersecurity Act 2024 / IM8.', zh: '本应用依据2012年个人数据保护法令、卫生部临床基因检测执业守则（2018）、医疗服务法令、2026年健康信息法案、政府科技局数码服务标准以及2024年网络安全法令／IM8设计。', ms: 'Dibina untuk mematuhi PDPA 2012, Kod Amalan MOH mengenai Ujian Genetik Klinikal (2018), Akta Perkhidmatan Penjagaan Kesihatan, Rang Undang-Undang Maklumat Kesihatan 2026, Piawaian Perkhidmatan Digital GovTech dan Akta Keselamatan Siber 2024 / IM8.', ta: 'PDPA 2012, மருத்துவ மரபணு பரிசோதனை குறித்த MOH நடைமுறை விதி (2018), சுகாதார சேவைச் சட்டம், சுகாதாரத் தகவல் மசோதா 2026, GovTech டிஜிட்டல் சேவைத் தரநிலைகள் மற்றும் இணையப் பாதுகாப்புச் சட்டம் 2024 / IM8 ஆகியவற்றுக்கு இணங்க கட்டப்பட்டது.' },
  'settings.ai_scope': { en: 'The FH Guide Assistant is scoped to general health education only and never provides individualised clinical assessment.', zh: 'FH健康助理仅限于一般健康教育，绝不提供个人化的临床评估。', ms: 'Pembantu Panduan FH terhad kepada pendidikan kesihatan am sahaja dan tidak pernah memberikan penilaian klinikal individu.', ta: 'FH வழிகாட்டி உதவியாளர் பொதுவான சுகாதாரக் கல்விக்கு மட்டுமே, தனிநபர் மருத்துவ மதிப்பீட்டை வழங்காது.' },

  /* ---- statuses and relationship labels ---- */
  'status.sent': { en: 'sent', zh: '已发送', ms: 'dihantar', ta: 'அனுப்பப்பட்டது' },
  'status.opened': { en: 'opened', zh: '已开启', ms: 'dibuka', ta: 'திறக்கப்பட்டது' },
  'status.registered': { en: 'registered', zh: '已注册', ms: 'didaftarkan', ta: 'பதிவு' },
  'status.booked': { en: 'booked', zh: '已预约', ms: 'ditempah', ta: 'முன்பதிவு' },
  'status.screened': { en: 'screened', zh: '已筛查', ms: 'disaring', ta: 'பரிசோதிக்கப்பட்டது' },
  'status.positive': { en: 'positive', zh: '阳性', ms: 'positif', ta: 'நேர்மறை' },
  'status.negative': { en: 'negative', zh: '阴性', ms: 'negatif', ta: 'எதிர்மறை' },
  'status.pending': { en: 'pending', zh: '待定', ms: 'menunggu', ta: 'நிலுவையில்' },
  'family.first_degree': { en: 'first-degree', zh: '一级亲属', ms: 'peringkat pertama', ta: 'முதல்-நிலை' },
  'family.sent_on': { en: 'Sent', zh: '发送于', ms: 'Dihantar', ta: 'அனுப்பப்பட்டது' },
  'family.opened_on': { en: 'opened', zh: '开启于', ms: 'dibuka', ta: 'திறந்தது' },
  'family.not_opened': { en: 'not opened yet', zh: '尚未开启', ms: 'belum dibuka', ta: 'இன்னும் திறக்கப்படவில்லை' },
  'family.no_alert': { en: 'No cascade alert sent yet', zh: '尚未发送级联提醒', ms: 'Belum ada makluman kaskad dihantar', ta: 'இன்னும் அடுக்கு எச்சரிக்கை அனுப்பப்படவில்லை' },
  'family.reminders': { en: 'reminder(s)', zh: '次提醒', ms: 'peringatan', ta: 'நினைவூட்டல்(கள்)' },
  'family.screened_as': { en: 'screened', zh: '筛查结果', ms: 'disaring', ta: 'பரிசோதனை' },

  /* ---- education & journey ---- */
  'edu.patient_title': { en: 'Understanding your FH diagnosis', zh: '了解您的FH诊断', ms: 'Memahami diagnosis FH anda', ta: 'உங்கள் FH நோயறிதலைப் புரிந்துகொள்ளுதல்' },
  'edu.relative_title': { en: 'Screening & family support centre', zh: '筛查与家庭支持中心', ms: 'Pusat saringan & sokongan keluarga', ta: 'பரிசோதனை & குடும்ப ஆதரவு மையம்' },
  'edu.patient_sub': { en: 'Medical guidance tailored for people living with Familial Hypercholesterolaemia.', zh: '专为家族性高胆固醇血症患者提供的医疗指引。', ms: 'Panduan perubatan khusus untuk penghidap Hiperkolesterolemia Keluarga.', ta: 'குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா உள்ளவர்களுக்கான மருத்துவ வழிகாட்டுதல்.' },
  'edu.relative_sub': { en: 'Medical guidance tailored for first-degree relatives of FH patients.', zh: '专为FH患者一级亲属提供的医疗指引。', ms: 'Panduan perubatan khusus untuk saudara peringkat pertama pesakit FH.', ta: 'FH நோயாளிகளின் முதல்-நிலை உறவினர்களுக்கான மருத்துவ வழிகாட்டுதல்.' },
  'edu.assistant_sub': { en: 'Ask clinical or screening questions in your own words. Answers come from a clinician-reviewed knowledge base.', zh: '用您自己的话询问临床或筛查问题。答案来自经临床审核的知识库。', ms: 'Tanya soalan klinikal atau saringan dalam perkataan anda sendiri. Jawapan datang daripada pangkalan pengetahuan yang disemak klinikal.', ta: 'மருத்துவ அல்லது பரிசோதனை கேள்விகளை உங்கள் சொந்த வார்த்தைகளில் கேளுங்கள். பதில்கள் மருத்துவர் மதிப்பாய்வு செய்த அறிவுத் தளத்திலிருந்து வருகின்றன.' },
  'edu.assistant_scope': { en: 'The assistant covers general information only. For your own results, treatment or eligibility, call HPB HealthLine on 1800 223 1313 or speak to your clinician.', zh: '助理仅提供一般资讯。关于您自身的结果、治疗或资格，请拨打保健促进局热线1800 223 1313或咨询您的医生。', ms: 'Pembantu ini meliputi maklumat am sahaja. Untuk keputusan, rawatan atau kelayakan anda sendiri, hubungi HPB HealthLine di 1800 223 1313 atau berjumpa doktor anda.', ta: 'உதவியாளர் பொதுவான தகவல்களை மட்டுமே வழங்குகிறது. உங்கள் சொந்த முடிவுகள், சிகிச்சை அல்லது தகுதிக்கு HPB HealthLine 1800 223 1313 ஐ அழைக்கவும்.' },
  'journey.diet': { en: 'FH-friendly diet tips', zh: 'FH饮食建议', ms: 'Tip diet mesra FH', ta: 'FH-க்கு ஏற்ற உணவுக் குறிப்புகள்' },
  'journey.active': { en: 'Staying active with FH', zh: '与FH共处的运动指南', ms: 'Kekal aktif dengan FH', ta: 'FH உடன் சுறுசுறுப்பாக இருத்தல்' },
  'journey.plan': { en: 'Your treatment plan', zh: '您的治疗方案', ms: 'Pelan rawatan anda', ta: 'உங்கள் சிகிச்சைத் திட்டம்' },
  'journey.community': { en: 'FH support community', zh: 'FH互助社群', ms: 'Komuniti sokongan FH', ta: 'FH ஆதரவு சமூகம்' },
  'journey.read': { en: 'Read guide', zh: '阅读指南', ms: 'Baca panduan', ta: 'வழிகாட்டியைப் படிக்க' },

  /* ---- personal voice / video note ---- */
  'media.title': { en: 'Add a personal note', zh: '加入个人留言', ms: 'Tambah nota peribadi', ta: 'தனிப்பட்ட குறிப்பைச் சேர்' },
  'media.intro': { en: 'A short voice or video note in your own voice makes this far harder to ignore than text alone.', zh: '用您自己的声音录一段简短语音或视频，比纯文字更难被忽略。', ms: 'Nota suara atau video pendek dalam suara anda sendiri jauh lebih sukar diabaikan daripada teks sahaja.', ta: 'உங்கள் சொந்தக் குரலில் ஒரு குறுகிய குரல் அல்லது வீடியோ குறிப்பு, உரையை விட புறக்கணிக்க கடினமானது.' },
  'media.record_audio': { en: 'Record a voice note', zh: '录制语音留言', ms: 'Rakam nota suara', ta: 'குரல் குறிப்பைப் பதிவு செய்' },
  'media.record_video': { en: 'Record a video note', zh: '录制视频留言', ms: 'Rakam nota video', ta: 'வீடியோ குறிப்பைப் பதிவு செய்' },
  'media.stop': { en: 'Stop recording', zh: '停止录制', ms: 'Henti rakaman', ta: 'பதிவை நிறுத்து' },
  'media.rerecord': { en: 'Record again', zh: '重新录制', ms: 'Rakam semula', ta: 'மீண்டும் பதிவு செய்' },
  'media.remove': { en: 'Remove note', zh: '移除留言', ms: 'Buang nota', ta: 'குறிப்பை நீக்கு' },
  'media.attached': { en: 'Personal note attached', zh: '已附上个人留言', ms: 'Nota peribadi dilampirkan', ta: 'தனிப்பட்ட குறிப்பு இணைக்கப்பட்டது' },
  /* ---- password reset ---- */
  'reset.forgot': { en: 'Forgot your password?', zh: '忘记密码？', ms: 'Lupa kata laluan anda?', ta: 'கடவுச்சொல்லை மறந்துவிட்டீர்களா?' },
  'reset.title': { en: 'Reset your password', zh: '重设您的密码', ms: 'Tetapkan semula kata laluan anda', ta: 'உங்கள் கடவுச்சொல்லை மீட்டமைக்கவும்' },
  'reset.intro': { en: 'Enter the email address on your account and we will send you a link to set a new password.', zh: '输入您账户的电子邮件地址，我们将发送重设密码的链接给您。', ms: 'Masukkan alamat e-mel akaun anda dan kami akan hantar pautan untuk menetapkan kata laluan baharu.', ta: 'உங்கள் கணக்கின் மின்னஞ்சல் முகவரியை உள்ளிடவும், புதிய கடவுச்சொல் அமைக்க இணைப்பு அனுப்புவோம்.' },
  'reset.send': { en: 'Send reset link', zh: '发送重设链接', ms: 'Hantar pautan tetapan semula', ta: 'மீட்டமைப்பு இணைப்பை அனுப்பு' },
  'reset.check': { en: 'Check your inbox and your spam folder. The link works once and expires in 30 minutes.', zh: '请查看收件箱与垃圾邮件夹。该链接仅可使用一次，30分钟后失效。', ms: 'Semak peti masuk dan folder spam anda. Pautan ini sah sekali sahaja dan tamat dalam 30 minit.', ta: 'உங்கள் இன்பாக்ஸ் மற்றும் ஸ்பேம் கோப்புறையைப் பார்க்கவும். இணைப்பு ஒருமுறை மட்டுமே, 30 நிமிடங்களில் காலாவதியாகும்.' },
  'reset.open': { en: 'Open the reset link', zh: '打开重设链接', ms: 'Buka pautan tetapan semula', ta: 'மீட்டமைப்பு இணைப்பைத் திற' },
  'reset.for': { en: 'Setting a new password for', zh: '正在为以下账户设置新密码：', ms: 'Menetapkan kata laluan baharu untuk', ta: 'இதற்கு புதிய கடவுச்சொல் அமைக்கிறது' },
  'reset.new': { en: 'New password (at least 8 characters)', zh: '新密码（至少8个字符）', ms: 'Kata laluan baharu (sekurang-kurangnya 8 aksara)', ta: 'புதிய கடவுச்சொல் (குறைந்தது 8 எழுத்துகள்)' },
  'reset.again': { en: 'Type it again', zh: '再输入一次', ms: 'Taip semula', ta: 'மீண்டும் தட்டச்சு செய்க' },
  'reset.signout': { en: 'Setting a new password signs you out everywhere else, in case someone else had access.', zh: '设置新密码后，其他所有装置将自动登出，以防他人曾获取访问权。', ms: 'Menetapkan kata laluan baharu akan log keluar anda di tempat lain, sekiranya orang lain mempunyai akses.', ta: 'புதிய கடவுச்சொல் அமைத்தால் மற்ற இடங்களில் வெளியேற்றப்படுவீர்கள்.' },
  'reset.save': { en: 'Save new password', zh: '保存新密码', ms: 'Simpan kata laluan baharu', ta: 'புதிய கடவுச்சொல்லைச் சேமி' },
  'reset.mismatch': { en: 'Those passwords do not match', zh: '两次输入的密码不一致', ms: 'Kata laluan tidak sepadan', ta: 'கடவுச்சொற்கள் பொருந்தவில்லை' },
  'reset.back': { en: 'Back to login', zh: '返回登录', ms: 'Kembali ke log masuk', ta: 'உள்நுழைவுக்குத் திரும்பு' },

  /* ---- PDPA data rights & accessibility ---- */
  'rights.title': { en: 'Your data rights', zh: '您的数据权利', ms: 'Hak data anda', ta: 'உங்கள் தரவு உரிமைகள்' },
  'rights.export': { en: 'Download everything we hold about you', zh: '下载我们持有的您的所有资料', ms: 'Muat turun semua yang kami simpan tentang anda', ta: 'உங்களைப் பற்றி நாங்கள் வைத்திருக்கும் அனைத்தையும் பதிவிறக்கவும்' },
  'rights.export_note': { en: 'A single JSON file, including your full consent history — which also serves as your consent receipt.', zh: '一份JSON文件，包含您完整的同意记录，同时可作为您的同意收据。', ms: 'Satu fail JSON, termasuk sejarah persetujuan penuh anda — yang juga berfungsi sebagai resit persetujuan.', ta: 'ஒரு JSON கோப்பு, உங்கள் முழு ஒப்புதல் வரலாறு உட்பட.' },
  'rights.erase': { en: 'Erase my account', zh: '删除我的账户', ms: 'Padam akaun saya', ta: 'என் கணக்கை அழி' },
  'rights.a11y': { en: 'Text size', zh: '文字大小', ms: 'Saiz teks', ta: 'உரை அளவு' },
  'rights.a11y_note': { en: 'Larger text applies across the whole app and is remembered on this device.', zh: '放大后的文字将套用于整个应用，并在本装置上记住此设置。', ms: 'Teks lebih besar digunakan di seluruh aplikasi dan diingati pada peranti ini.', ta: 'பெரிய உரை முழு செயலியிலும் பயன்படும், இந்தச் சாதனத்தில் நினைவில் வைக்கப்படும்.' },

  'media.from': { en: 'A personal message from', zh: '来自以下人士的留言：', ms: 'Mesej peribadi daripada', ta: 'இவரிடமிருந்து தனிப்பட்ட செய்தி' },
};

/* --------------------------------------------- clinical message templates */

export const TEMPLATE_TRANSLATIONS = {
  zh: {
    sibling: ['给兄弟姐妹',
      '嗨{{relative}}，我最近做了例常体检，发现自己有一种称为FH（家族性高胆固醇血症）的遗传性胆固醇问题。因为它会在家族中遗传，我们的父母、兄弟姐妹和孩子都有50%的机会携带此基因。这完全是遗传性的，及早筛查便能有效控制。我强烈建议你了解一下，并考虑预约有津贴的咨询。'],
    parent: ['给父母',
      '嗨{{relative}}，我最近的检测显示我患有家族性高胆固醇血症（FH）——一种遗传性的高胆固醇疾病。它通过家族遗传，因此可能来自您这一方。一个简单的津贴血液检测就能查明。我附上了安全链接，内有资料和预约选项。'],
    child: ['给子女',
      '嗨{{relative}}，我发现自己携带家族性高胆固醇血症（FH）基因。这意味着你也有高达50%的机会携带它。不必担心——现在做个简单的血液检测，就能保护你一辈子的心脏健康。以下链接有完整说明，也可直接预约。'],
    other: ['给其他亲属',
      '嗨{{relative}}，我最近发现自己患有家族性高胆固醇血症（FH）——一种遗传性胆固醇疾病。由于它在血缘中遗传，近亲也可能有风险。这个安全链接说明了它的含义以及如何安排有津贴的检查。'],
  },
  ms: {
    sibling: ['Untuk adik-beradik',
      'Hai {{relative}}, saya baru menjalani pemeriksaan kesihatan rutin dan mendapati saya mempunyai sifat kolesterol warisan yang dipanggil FH (Hiperkolesterolemia Keluarga). Kerana ia diwarisi dalam keluarga, ibu bapa, adik-beradik dan anak-anak kita mempunyai peluang 50% untuk membawanya juga. Ia sepenuhnya genetik dan sangat boleh diurus dengan saringan awal. Saya amat menggalakkan anda melihatnya dan mempertimbangkan tempahan konsultasi bersubsidi.'],
    parent: ['Untuk ibu bapa',
      'Hai {{relative}}, ujian saya baru-baru ini menunjukkan saya membawa Hiperkolesterolemia Keluarga (FH) — keadaan kolesterol tinggi yang diwarisi. Ia diturunkan dalam keluarga, jadi mungkin datang dari pihak anda. Satu ujian darah bersubsidi yang mudah boleh menyemaknya. Saya sertakan pautan selamat dengan maklumat dan pilihan tempahan.'],
    child: ['Untuk anak-anak',
      'Hai {{relative}}, saya mendapati saya membawa gen Hiperkolesterolemia Keluarga (FH). Ini bermakna anda mempunyai sehingga 50% peluang membawanya juga. Tidak perlu risau — satu ujian darah mudah sekarang melindungi jantung anda seumur hidup. Pautan di bawah menerangkan semuanya dan membolehkan anda menempah.'],
    other: ['Untuk saudara lain',
      'Hai {{relative}}, saya baru mendapati saya mempunyai Hiperkolesterolemia Keluarga (FH) — keadaan kolesterol yang diwarisi. Kerana ia mengalir dalam keturunan, saudara terdekat juga mungkin berisiko. Pautan selamat ini menerangkan maksudnya dan cara mengatur pemeriksaan bersubsidi.'],
  },
  ta: {
    sibling: ['சகோதர சகோதரிகளுக்கு',
      'வணக்கம் {{relative}}, சமீபத்தில் வழக்கமான உடல் பரிசோதனையில் எனக்கு FH (குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா) எனும் மரபுவழி கொலஸ்டிரால் நிலை இருப்பது தெரிந்தது. இது குடும்பங்களில் பரவுவதால், நம் பெற்றோர், சகோதரர்கள் மற்றும் குழந்தைகளுக்கு 50% வாய்ப்பு உள்ளது. இது முற்றிலும் மரபணு சார்ந்தது, முன்கூட்டிய பரிசோதனையால் நன்கு கட்டுப்படுத்தலாம். நீங்கள் இதைப் பார்த்து, மானிய ஆலோசனையை முன்பதிவு செய்யுமாறு கேட்டுக்கொள்கிறேன்.'],
    parent: ['பெற்றோருக்கு',
      'வணக்கம் {{relative}}, எனது சமீபத்திய பரிசோதனையில் எனக்கு குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா (FH) இருப்பது தெரிந்தது — இது மரபுவழி அதிக கொலஸ்டிரால் நிலை. இது குடும்பத்தில் பரவுவதால் உங்கள் பக்கத்திலிருந்து வந்திருக்கலாம். எளிய மானிய ரத்தப் பரிசோதனை மூலம் சரிபார்க்கலாம். தகவல் மற்றும் முன்பதிவு விருப்பத்துடன் பாதுகாப்பான இணைப்பை இணைத்துள்ளேன்.'],
    child: ['குழந்தைகளுக்கு',
      'வணக்கம் {{relative}}, எனக்கு குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா (FH) மரபணு இருப்பது தெரிந்தது. அதாவது உங்களுக்கும் 50% வரை வாய்ப்பு உள்ளது. கவலைப்பட வேண்டாம் — இப்போது ஒரு எளிய ரத்தப் பரிசோதனை வாழ்நாள் முழுவதும் உங்கள் இதயத்தைப் பாதுகாக்கும். கீழே உள்ள இணைப்பில் விளக்கமும் முன்பதிவும் உள்ளது.'],
    other: ['மற்ற உறவினர்களுக்கு',
      'வணக்கம் {{relative}}, சமீபத்தில் எனக்கு குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா (FH) இருப்பது தெரிந்தது — இது மரபுவழி கொலஸ்டிரால் நிலை. இது ரத்த வழியில் பரவுவதால் நெருங்கிய உறவினர்களுக்கும் அபாயம் இருக்கலாம். இந்தப் பாதுகாப்பான இணைப்பு அதன் பொருளையும் மானியப் பரிசோதனையை ஏற்பாடு செய்யும் முறையையும் விளக்குகிறது.'],
  },
};

/* --------------------------------------------------- FAQ translations --- */
/* Keyed by the English question so the seeder can resolve the row id.      */

export const FAQ_TRANSLATIONS = {
  'What is FH?': {
    zh: ['什么是FH？', '家族性高胆固醇血症（FH）是一种遗传疾病，会阻碍肝脏自然清除血液中的低密度脂蛋白（LDL，即"坏"胆固醇）。与可因生活方式、饮食或体重而波动的一般高胆固醇不同，FH自出生起便因基因变异而存在，需要积极的临床干预来维持心血管健康。'],
    ms: ['Apakah itu FH?', 'Hiperkolesterolemia Keluarga (FH) ialah keadaan genetik yang diwarisi yang menghalang hati daripada membuang kolesterol LDL ("jahat") daripada aliran darah secara semula jadi. Tidak seperti kolesterol tinggi biasa yang boleh berubah mengikut gaya hidup, diet atau berat badan, FH hadir sejak lahir akibat variasi gen dan memerlukan intervensi klinikal proaktif.'],
    ta: ['FH என்றால் என்ன?', 'குடும்ப ஹைப்பர்கொலஸ்டிரோலீமியா (FH) என்பது ஒரு மரபுவழி நிலை, இது கல்லீரல் ரத்தத்திலிருந்து LDL ("கெட்ட") கொலஸ்டிராலை இயற்கையாக அகற்றுவதைத் தடுக்கிறது. வாழ்க்கை முறை, உணவு அல்லது எடையால் மாறக்கூடிய சாதாரண அதிக கொலஸ்டிராலைப் போலன்றி, FH மரபணு மாற்றத்தால் பிறப்பிலிருந்தே உள்ளது மற்றும் செயலூக்கமான மருத்துவ சிகிச்சை தேவைப்படுகிறது.'],
  },
  'How likely am I to have inherited it?': {
    zh: ['我遗传到的可能性有多大？', 'FH是常染色体显性遗传。如果父母、兄弟姐妹或子女确诊携带FH基因变异，无论您感觉多健康，您都有高达50%的机会携带相同的变异。'],
    ms: ['Berapa besar kemungkinan saya mewarisinya?', 'FH adalah autosomal dominan. Jika ibu bapa, adik-beradik atau anak mempunyai varian FH yang disahkan, anda mempunyai sehingga 50% peluang membawa varian yang sama, tidak kira betapa sihat anda berasa.'],
    ta: ['நான் அதைப் பெற்றிருக்கும் வாய்ப்பு எவ்வளவு?', 'FH ஆட்டோசோமல் டாமினன்ட் ஆகும். பெற்றோர், சகோதரர் அல்லது குழந்தைக்கு உறுதிசெய்யப்பட்ட FH மாறுபாடு இருந்தால், நீங்கள் எவ்வளவு ஆரோக்கியமாக உணர்ந்தாலும், அதே மாறுபாட்டைக் கொண்டிருக்க 50% வரை வாய்ப்பு உள்ளது.'],
  },
  'What does screening actually involve?': {
    zh: ['筛查具体包括什么？', '对大多数一级亲属而言，只需在综合诊疗所抽一次血，用时不到30分钟。若家族变异已知，基因评估中心可提供针对性的基因检测。'],
    ms: ['Apakah yang terlibat dalam saringan?', 'Bagi kebanyakan saudara peringkat pertama, ia hanya satu ujian darah di poliklinik, mengambil masa kurang 30 minit. Jika varian keluarga sudah diketahui, ujian genetik sasaran mungkin ditawarkan di Pusat Penilaian Genomik.'],
    ta: ['பரிசோதனையில் என்ன அடங்கும்?', 'பெரும்பாலான முதல்-நிலை உறவினர்களுக்கு, இது பாலிகிளினிக்கில் ஒரு ரத்தப் பரிசோதனை மட்டுமே, 30 நிமிடங்களுக்கும் குறைவாக ஆகும். குடும்ப மாறுபாடு ஏற்கனவே தெரிந்திருந்தால், மரபணு மதிப்பீட்டு மையத்தில் இலக்கு மரபணு பரிசோதனை வழங்கப்படலாம்.'],
  },
  'Is my genetic data safe?': {
    zh: ['我的基因数据安全吗？', 'FH家庭连线只储存诊断"状态"，绝不储存完整基因报告。所有数据依据2012年个人数据保护法令与卫生部数据治理框架处理，您可在设置中自行控制各项同意开关，并有明文的数据保留政策。'],
    ms: ['Adakah data genetik saya selamat?', 'FH Family Connect menyimpan status diagnosis sahaja — bukan laporan genetik penuh anda. Data dikendalikan di bawah PDPA 2012 dan tadbir urus data MOH, dengan togol persetujuan berperingkat yang anda kawal dalam Tetapan serta dasar pengekalan data yang didokumenkan.'],
    ta: ['எனது மரபணு தரவு பாதுகாப்பானதா?', 'FH Family Connect நோயறிதல் நிலையை மட்டுமே சேமிக்கிறது — உங்கள் முழு மரபணு அறிக்கையை அல்ல. தரவு PDPA 2012 மற்றும் MOH தரவு நிர்வாகத்தின் கீழ் கையாளப்படுகிறது, அமைப்புகளில் நீங்கள் கட்டுப்படுத்தும் ஒப்புதல் விருப்பங்கள் மற்றும் ஆவணப்படுத்தப்பட்ட தரவு தக்கவைப்புக் கொள்கையுடன்.'],
  },
  "Why lifestyle alone isn't enough (medications)": {
    zh: ['为何仅靠生活方式不够（药物治疗）', '他汀类及其他降脂药物能纠正导致FH的特定受体问题。饮食与运动固然有益，但单靠它们通常只能降低FH患者所需降幅的一小部分。'],
    ms: ['Mengapa gaya hidup sahaja tidak mencukupi (ubat)', 'Statin dan ubat penurun lipid lain membetulkan masalah reseptor khusus yang menyebabkan FH. Diet dan senaman berharga, tetapi dengan sendirinya biasanya menurunkan LDL hanya sebahagian kecil daripada yang diperlukan dalam FH.'],
    ta: ['வாழ்க்கை முறை மட்டும் ஏன் போதாது (மருந்துகள்)', 'ஸ்டேடின்கள் மற்றும் பிற லிப்பிட் குறைப்பு மருந்துகள் FH-ஐ ஏற்படுத்தும் குறிப்பிட்ட ஏற்பி பிரச்சினையை சரிசெய்கின்றன. உணவு மற்றும் உடற்பயிற்சி மதிப்புமிக்கவை, ஆனால் தனியாக அவை FH-இல் தேவைப்படுவதில் ஒரு பகுதியை மட்டுமே குறைக்கின்றன.'],
  },
};

/* --------------------------------------------- education translations --- */

export const EDUCATION_TRANSLATIONS = {
  'The power of proactive cascade screening': {
    zh: ['主动级联筛查的力量', 'FH常被称为"隐形风险"。许多人自觉健康、体能良好，但高LDL胆固醇自出生起便在动脉内悄悄累积。及早检测有如一道强大的生命防护。'],
    ms: ['Kuasa saringan kaskad proaktif', 'FH sering dipanggil "risiko halimunan". Ramai individu berasa sihat dan cergas sementara kolesterol LDL tinggi diam-diam terkumpul dalam arteri sejak lahir. Ujian awal bertindak sebagai perisai hidup yang besar.'],
    ta: ['செயலூக்க அடுக்கு பரிசோதனையின் சக்தி', 'FH பெரும்பாலும் "கண்ணுக்குத் தெரியாத ஆபத்து" எனப்படுகிறது. பலர் ஆரோக்கியமாக உணர்ந்தாலும், அதிக LDL கொலஸ்டிரால் பிறப்பிலிருந்தே தமனிகளில் அமைதியாகச் சேர்கிறது. முன்கூட்டிய பரிசோதனை ஒரு பெரிய உயிர்க் கவசமாகச் செயல்படுகிறது.'],
  },
  '100% manageable & preventable': {
    zh: ['100%可管理与可预防', '及早发现后，FH不会带来额外风险。标准的每日药片能绕过肝脏问题，将您的风险降回与一般人群完全相同的水平。'],
    ms: ['100% boleh diurus & dicegah', 'Dengan pengesanan awal, FH tidak membawa risiko tambahan. Pil harian standard memintas masalah hati sepenuhnya, mengurangkan risiko anda kembali kepada tahap populasi umum.'],
    ta: ['100% நிர்வகிக்கக்கூடியது & தடுக்கக்கூடியது', 'முன்கூட்டிய கண்டறிதலுடன், FH கூடுதல் ஆபத்தைத் தராது. நிலையான தினசரி மாத்திரைகள் கல்லீரல் பிரச்சினையை முற்றிலும் கடந்து, உங்கள் ஆபத்தை பொது மக்கள் அளவுக்குக் குறைக்கின்றன.'],
  },
  'Why diet alone is not enough': {
    zh: ['为何仅靠饮食不够', 'FH是肝脏清除LDL胆固醇机制的缺陷，而非饮食所致。饮食与运动有帮助，但无法单独纠正潜在的遗传机制。'],
    ms: ['Mengapa diet sahaja tidak mencukupi', 'FH ialah kecacatan dalam cara hati membuang kolesterol LDL, bukan hasil daripada apa yang anda makan. Diet dan senaman membantu, tetapi tidak dapat membetulkan mekanisme genetik yang mendasarinya.'],
    ta: ['உணவு மட்டும் ஏன் போதாது', 'FH என்பது கல்லீரல் LDL கொலஸ்டிராலை அகற்றும் விதத்தில் உள்ள குறைபாடு, நீங்கள் உண்பதன் விளைவு அல்ல. உணவும் உடற்பயிற்சியும் உதவும், ஆனால் அடிப்படை மரபணு வழிமுறையைத் தாமாகச் சரிசெய்ய முடியாது.'],
  },
  'Schedule your evaluation': {
    zh: ['安排您的评估', '在最靠近的综合诊疗所做一次简单的评估或诊断血液检测，即可获得明确答案。保护您自己，也保护您的下一代。'],
    ms: ['Jadualkan penilaian anda', 'Penilaian atau ujian darah diagnostik yang mudah di poliklinik berdekatan akan memberikan kejelasan mutlak. Lindungi diri anda dan generasi akan datang.'],
    ta: ['உங்கள் மதிப்பீட்டைத் திட்டமிடுங்கள்', 'உங்கள் அருகிலுள்ள பாலிகிளினிக்கில் எளிய மதிப்பீடு அல்லது கண்டறியும் ரத்தப் பரிசோதனை முழுமையான தெளிவைத் தரும். உங்களையும் உங்கள் எதிர்கால சந்ததியையும் பாதுகாக்கவும்.'],
  },
};

/** Resolve a UI string with English fallback. */
export function t(strings, key, lang) {
  const row = strings[key];
  if (!row) return key;
  return row[lang] || row.en || key;
}
