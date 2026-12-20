import type { CategoryId } from '../types/tools';
import type { LanguageCode } from './types';

export interface LocalizedCategoryCopy {
  name: string;
  shortName: string;
  description: string;
}

export const CATEGORY_TRANSLATIONS: Record<
  Exclude<LanguageCode, 'en'>,
  Record<CategoryId, LocalizedCategoryCopy>
> = {
  sw: {
    image: {
      name: 'Zana za Picha na Taswira',
      shortName: 'Picha',
      description: 'Zana 17 za picha ndani ya kivinjari: bana ukubwa, kata, ondoa mandharinyuma, kolagi, boresha, weka alama ya maji na picha za pasipoti.',
    },
    pdf: {
      name: 'Zana za PDF na Nyaraka',
      shortName: 'PDF & Nyaraka',
      description: 'Zana 16 za PDF na Word: unganisha, gawanya, bana, badilisha PDF/Word/Picha, saini, linda kwa nenosiri na soma nyaraka.',
    },
    design: {
      name: 'Ubunifu wa Michoro',
      shortName: 'Ubunifu',
      description: 'Studio 15 za ubunifu: tengeneza nembo, mabango, vipeperushi, kadi za mwaliko, vijipicha vya YouTube, vyeti na rangi za chapa.',
    },
    wallpaper: {
      name: 'Studio ya Mandhari',
      shortName: 'Mandhari',
      description: 'Zana 14 za mandhari: jenereta ya AI, 4K & HD, simu na kompyuta, mandhari hai GIF/video, 3D, gradient, asili, Kiislamu, wanandoa, nukuu na kolagi.',
    },
    writing: {
      name: 'Uandishi na Lugha',
      shortName: 'Uandishi',
      description: 'Zana 13 za uandishi: sarufi, mpangilio wa maandishi, muhtasari, manukuu, hashtag, barua pepe, hadithi, tafsiri na msamiati.',
    },
    business: {
      name: 'Zana za Biashara na Fedha',
      shortName: 'Biashara',
      description: 'Studio 14 za biashara: ankara, risiti, nukuu, hati za mshahara, QR, faida, ubadilishaji sarafu, mipango ya biashara, stoo na kodi.',
    },
    study: {
      name: 'Elimu na Masomo',
      shortName: 'Masomo',
      description: 'Zana 12 za kujifunzia: masomo ya Kiingereza, mazoezi ya sarufi, kikokotoo cha hisabati, kadi za maswali, majaribio, ratiba na usomaji.',
    },
    everyday: {
      name: 'Matumizi ya Kila Siku',
      shortName: 'Kila Siku',
      description: 'Zana 12 za kila siku: kikokotoo cha kawaida na kisayansi, umri na tarehe, vipimo, saa ya kupima, kipima muda, nenosiri na skana ya QR.',
    },
    entertainment: {
      name: 'Burudani na Michezo',
      shortName: 'Burudani',
      description: 'Michezo 11 ya burudani: vitendawili, mafumbo ya akili, chemsha bongo, vichekesho, gurudumu la bahati, maneno na michezo ya kumbukumbu.',
    },
    social: {
      name: 'Mitandao ya Kijamii',
      shortName: 'Mitandao',
      description: 'Zana 8 za wabunifu: manukuu ya Instagram na TikTok, maelezo ya YouTube, hashtag, wasifu, majina ya watumiaji na kalenda ya machapisho.',
    },
    developer: {
      name: 'Zana za Wasanidi na Tovuti',
      shortName: 'Kodi & Tovuti',
      description: 'Zana 9 za msimbo: panga na punguza HTML/CSS/JS/JSON, badilisha rangi, tagi za meta, gradient za CSS na ukaguzi wa nenosiri.',
    },
    career: {
      name: 'Taaluma na Tija',
      shortName: 'Taaluma',
      description: 'Zana 10 za kazi: mtengenezaji wa CV, barua za maombi, orodha ya kazi, mipango ya kila siku, malengo, kumbukumbu za vikao na tabia.',
    },
  },
  lg: {
    image: {
      name: 'Ebikozesebwa by’Ebifaananyi',
      shortName: 'Ebifaananyi',
      description: 'Ebikozesebwa 17 eby’ebifaananyi mu bulawuza: kendeeza sayizi, kyusa obunene, sala, jjawo emabega, kolagi, longa n’ebifaananyi bya pasipooti.',
    },
    pdf: {
      name: 'Ebikozesebwa bya PDF n’Ebiwandiiko',
      shortName: 'PDF & Biwandiiko',
      description: 'Ebikozesebwa 16 ebya PDF ne Word: gatta, yawula, kendeeza obunene, kyusa PDF/Word/Ebifaananyi, ssaako omukono n’okukuuma ne pasiwadi.',
    },
    design: {
      name: 'Okudizayina Ebifaananyi',
      shortName: 'Dizayini',
      description: 'Ebifo 15 eby’okudizayina: kola obubonero bw’ekitongole, ebipande, ebikadi by’okuyita, ebifaananyi bya YouTube, satifikeeti ne langi.',
    },
    wallpaper: {
      name: 'Ekifo ky’Ebifaananyi by’Oku Ssikiriini',
      shortName: 'Bipande by’Oku Ssikiriini',
      description: 'Ebikozesebwa 14 ebya wallpaper: AI, 4K & HD, essimu ne kompyuta, ebifaananyi ebitambula, 3D, gradient, obutonde, Obusiraamu n’ebigambo.',
    },
    writing: {
      name: 'Okuwandiika n’Ennimi',
      shortName: 'Okuwandiika',
      description: 'Ebikozesebwa 13 eby’okuwandiika: amateeka g’olulimi, okutereeza ebigambo, obufunze, emeyilo, amabaluwa, emboozi, okuvvuunula n’ebigambo.',
    },
    business: {
      name: 'Ebikozesebwa bya Bizinensi n’Ensimbi',
      shortName: 'Bizinensi',
      description: 'Ebikozesebwa 14 ebya bizinensi: yinvoyisi, lisiiti, ebisale, QR, okubala amagoba, okuwanyisa ensimbi, entegeka ya bizinensi, sitooko n’omusolo.',
    },
    study: {
      name: 'Ebyenjigiriza n’Okusoma',
      shortName: 'Okusoma',
      description: 'Ebikozesebwa 12 eby’okusoma: emisomo gy’Olungereza, okwegezaamu, kalikuleeta y’okubala, kaadi z’okujjukira, ebibuuzo n’entegeka y’okubala.',
    },
    everyday: {
      name: 'Eby’Okukozesa Buli Lunaku',
      shortName: 'Buli Lunaku',
      description: 'Ebikozesebwa 12 ebya buli lunaku: kalikuleeta, okubala emyaka n’ennaku, okukyusa ebipimo, essaawa y’okupima, pasiwadi, kalenda ne QR.',
    },
    entertainment: {
      name: 'Okwesanyusaamu n’Emizannyo',
      shortName: 'Okwesanyusaamu',
      description: 'Emizannyo 11 egy’obwongo: ebikokyo, obulimi bw’obwongo, ebibuuzo by’okwesanyusaamu, engero, namuziga y’omukisa n’emizannyo gy’ebigambo.',
    },
    social: {
      name: 'Emikutu gy’Empuliziganya',
      shortName: 'Emikutu',
      description: 'Ebikozesebwa 8 eby’abakola ebintu ku mikutu: ebigambo bya Instagram ne TikTok, ennyonnyola ya YouTube, hashtag, bio ne kalenda.',
    },
    developer: {
      name: 'Okuzimba Emikutu n’Okupangisa Kodi',
      shortName: 'Kodi & Mukutu',
      description: 'Ebikozesebwa 9 eby’abakugu mu kompyuta: tereza HTML/CSS/JS/JSON, kyusa langi, meta tags, gradient za CSS n’okugezesa amaanyi ga pasiwadi.',
    },
    career: {
      name: 'Emirimu n’Obufuzi bw’Ebiseera',
      shortName: 'Emirimu',
      description: 'Ebikozesebwa 10 eby’emirimu: okukola CV, amabaluwa g’okusaba omulimu, olukalala lw’emirimu, entegeka y’olunaku, ebigendererwa n’empisa.',
    },
  },
  fr: {
    image: {
      name: 'Outils Image & Photo',
      shortName: 'Images',
      description: '17 outils photo privés dans le navigateur : compresser, redimensionner, recadrer, détourer, coller, améliorer, filigraner et photos d’identité.',
    },
    pdf: {
      name: 'Outils PDF & Documents',
      shortName: 'PDF & Docs',
      description: '16 outils PDF & Word locaux : fusionner, diviser, compresser, convertir PDF/Word/Images, filigraner, signer, protéger et lire.',
    },
    design: {
      name: 'Design Graphique',
      shortName: 'Design',
      description: '15 studios de création interactifs : logos, affiches, flyers, invitations, miniatures YouTube, bannières, certificats et palettes.',
    },
    wallpaper: {
      name: 'Studio Fond d’écran',
      shortName: 'Fonds d’écran',
      description: '14 créateurs de fonds d’écran : studio IA, 4K & HD, mobile et bureau, animé GIF/vidéo, 3D, dégradés, abstrait, nature, islamique, couple, citation et collage.',
    },
    writing: {
      name: 'Rédaction & Langues',
      shortName: 'Rédaction',
      description: '13 outils d’écriture : grammaire, formateur, résumé, légendes, hashtags, e-mails, lettres de motivation, récits, traduction et vocabulaire.',
    },
    business: {
      name: 'Outils Business & Finance',
      shortName: 'Business',
      description: '14 studios pro : factures, reçus, devis, fiches de paie, QR/codes-barres, marges, devises, business plans, stock, dépenses et impôts.',
    },
    study: {
      name: 'Éducation & Études',
      shortName: 'Études',
      description: '12 espaces d’apprentissage : cours d’anglais, exercices de grammaire, calculatrice maths, fiches, quiz, emploi du temps, planning et lecture.',
    },
    everyday: {
      name: 'Utilitaires du Quotidien',
      shortName: 'Utilitaires',
      description: '12 outils essentiels : calculatrices standard et scientifique, âge et dates, convertisseur d’unités, chronomètre, minuteur, mots de passe et QR.',
    },
    entertainment: {
      name: 'Divertissement & Jeux',
      shortName: 'Jeux',
      description: '11 jeux interactifs : énigmes, casse-têtes, quiz, blagues du jour, trivia, roue aléatoire, mots, mémoire et puzzles.',
    },
    social: {
      name: 'Réseaux Sociaux',
      shortName: 'Social',
      description: '8 studios créateurs : légendes Instagram & TikTok, descriptions YouTube, hashtags groupés, bios, pseudos, idées et calendrier éditorial.',
    },
    developer: {
      name: 'Développement & Web',
      shortName: 'Dev',
      description: '9 outils code locaux : formater et minifier HTML/CSS/JS/JSON, convertir les couleurs, balises meta, dégradés CSS et aperçu sécurisé.',
    },
    career: {
      name: 'Carrière & Productivité',
      shortName: 'Carrière',
      description: '10 espaces pro : créateur de CV, lettres de candidature, bios, tâches, planning quotidien, objectifs, notes de réunion, projets et habitudes.',
    },
  },
  ar: {
    image: {
      name: 'أدوات الصور والتصوير',
      shortName: 'الصور',
      description: '17 أداة صور تعمل بخصوصية في المتصفح: ضغط، تغيير الحجم، قص، إزالة الخلفية، كولاج، تحسين الصور وصور الجواز.',
    },
    pdf: {
      name: 'أدوات PDF والمستندات',
      shortName: 'PDF والمستندات',
      description: '16 أداة محلية لملفات PDF وWord: دمج، تقسيم، ضغط، تحويل PDF والصور، علامة مائية، توقيع إلكتروني وحماية.',
    },
    design: {
      name: 'التصميم الجرافيكي',
      shortName: 'التصميم',
      description: '15 استوديو تصميم تفاعلي: الشعارات، الملصقات، الدعوات، صور يوتيوب المصغرة، الشهادات ولوحات الألوان.',
    },
    wallpaper: {
      name: 'استوديو الخلفيات',
      shortName: 'الخلفيات',
      description: '14 أداة لإنشاء الخلفيات: الذكاء الاصطناعي، 4K وHD، الهاتف والكمبيوتر، خلفيات متحركة، ثلاثية الأبعاد، إسلامية، اقتباسات وكولاج.',
    },
    writing: {
      name: 'الكتابة واللغات',
      shortName: 'الكتابة',
      description: '13 أداة كتابة: التدقيق النحوي، تنسيق النصوص، التلخيص، الرسائل، الترجمة، إعادة الصياغة وبناء المفردات.',
    },
    business: {
      name: 'أدوات الأعمال والمالية',
      shortName: 'الأعمال',
      description: '14 أداة احترافية: الفواتير، الإيصالات، عروض الأسعار، قسائم الرواتب، رموز QR، العملات، خطط العمل والضرائب.',
    },
    study: {
      name: 'التعليم والدراسة',
      shortName: 'الدراسة',
      description: '12 مساحة تعلم: دروس الإنجليزية، تمارين القواعد، الآلة الحاسبة الرياضية، البطاقات التعليمية، الاختبارات وجداول المذاكرة.',
    },
    everyday: {
      name: 'الأدوات اليومية',
      shortName: 'اليومية',
      description: '12 أداة أساسية: الآلة الحاسبة العادية والعلمية، حاسبة العمر والتاريخ، محول الوحدات، المؤقت، كلمات المرور وQR.',
    },
    entertainment: {
      name: 'الترفيه والألعاب',
      shortName: 'الترفيه',
      description: '11 لعبة تفاعلية: الألغاز، تحديات المنطق، الاختبارات، النكت اليومية، عجلة الحظ، الكلمات وألعاب الذاكرة.',
    },
    social: {
      name: 'وسائل التواصل الاجتماعي',
      shortName: 'التواصل',
      description: '8 أدوات لصناع المحتوى: نصوص إنستغرام وتيك توك، وصف يوتيوب، الوسوم، السير الذاتية وتقويم المحتوى.',
    },
    developer: {
      name: 'تطوير الويب والبرمجة',
      shortName: 'البرمجة',
      description: '9 أدوات برمجية محلية: تنسيق وتصغير HTML/CSS/JS/JSON، محول الألوان، وسوم SEO ومعاينة HTML الآمنة.',
    },
    career: {
      name: 'المسيرة المهنية والإنتاجية',
      shortName: 'المهنة',
      description: '10 مساحات عمل: صانع السيرة الذاتية، خطابات التقديم، المهام، المخطط اليومي، الأهداف، محاضر الاجتماعات والعادات.',
    },
  },
  es: {
    image: {
      name: 'Herramientas de Imagen y Foto',
      shortName: 'Imágenes',
      description: '17 herramientas privadas de foto en el navegador: comprimir, redimensionar, recortar, quitar fondos, collage, mejorar, marca de agua y pasaporte.',
    },
    pdf: {
      name: 'Herramientas PDF y Documentos',
      shortName: 'PDF y Docs',
      description: '16 herramientas locales PDF y Word: unir, dividir, comprimir, convertir PDF/Word/Imágenes, marcar agua, firmar, proteger y ver.',
    },
    design: {
      name: 'Diseño Gráfico',
      shortName: 'Diseño',
      description: '15 estudios creativos interactivos: logotipos, pósteres, folletos, invitaciones, miniaturas de YouTube, banners, certificados y paletas.',
    },
    wallpaper: {
      name: 'Estudio de Fondos',
      shortName: 'Fondos',
      description: '14 creadores de fondos de pantalla: IA, 4K y HD, móvil y escritorio, en vivo GIF/video, 3D, degradados, abstracto, naturaleza, islámico, pareja, citas y collage.',
    },
    writing: {
      name: 'Escritura e Idiomas',
      shortName: 'Escritura',
      description: '13 estudios prácticos: gramática, formateador, resumen, textos sociales, hashtags, correos, cartas, relatos, traductor y vocabulario.',
    },
    business: {
      name: 'Herramientas de Negocio',
      shortName: 'Negocios',
      description: '14 estudios de gestión: facturas, recibos, presupuestos, nóminas, QR/barras, márgenes, divisas, plan de negocio, inventario, gastos e impuestos.',
    },
    study: {
      name: 'Educación y Estudio',
      shortName: 'Estudio',
      description: '12 espacios de estudio: lecciones de inglés, gramática, calculadora matemática, tarjetas, cuestionarios, horarios, exámenes y lectura.',
    },
    everyday: {
      name: 'Utilidades Diarias',
      shortName: 'Diarias',
      description: '12 utilidades clave: calculadoras estándar y científica, edad y fechas, conversor de unidades, cronómetro, temporizador, contraseñas y escáner QR.',
    },
    entertainment: {
      name: 'Entretenimiento y Juegos',
      shortName: 'Ocio',
      description: '11 juegos interactivos: acertijos, retos lógicos, cuestionarios, chistes, trivia, ruleta, palabras, memoria y puzles.',
    },
    social: {
      name: 'Redes Sociales',
      shortName: 'Social',
      description: '8 herramientas para creadores: pies para Instagram y TikTok, descripciones YouTube, hashtags, biografías, nombres de usuario y calendario.',
    },
    developer: {
      name: 'Desarrollo y Sitios Web',
      shortName: 'Dev',
      description: '9 utilidades de código locales: formatear y minificar HTML/CSS/JS/JSON, convertir colores, metaetiquetas, degradados CSS y vista HTML segura.',
    },
    career: {
      name: 'Carrera y Productividad',
      shortName: 'Carrera',
      description: '10 espacios de productividad: creador de CV, cartas de empleo, biografías, listas, agenda diaria, metas, actas, proyectos y hábitos.',
    },
  },
  pt: {
    image: {
      name: 'Ferramentas de Imagem e Foto',
      shortName: 'Imagens',
      description: '17 ferramentas privadas de foto no navegador: comprimir, redimensionar, cortar, remover fundo, colagem, melhorar, marca d’água e passaporte.',
    },
    pdf: {
      name: 'Ferramentas de PDF e Documentos',
      shortName: 'PDF e Docs',
      description: '16 ferramentas locais de PDF e Word: juntar, dividir, comprimir, converter PDF/Word/Imagens, marca d’água, assinar, proteger e ler.',
    },
    design: {
      name: 'Design Gráfico',
      shortName: 'Design',
      description: '15 estúdios criativos interativos: logotipos, cartazes, panfletos, convites, miniaturas YouTube, banners, certificados e paletas de cores.',
    },
    wallpaper: {
      name: 'Estúdio de Papéis de Parede',
      shortName: 'Papéis de Parede',
      description: '14 criadores completos: IA, 4K e HD, celular e desktop, animado GIF/vídeo, 3D, degradês, abstrato, natureza, islâmico, estético, casal, citações e colagem.',
    },
    writing: {
      name: 'Escrita e Idiomas',
      shortName: 'Escrita',
      description: '13 estúdios práticos: gramática, formatador, resumo, legendas, hashtags, e-mails, cartas de apresentação, histórias, tradutor e vocabulário.',
    },
    business: {
      name: 'Negócios e Finanças',
      shortName: 'Negócios',
      description: '14 estúdios empresariais: faturas, recibos, orçamentos, holerites, QR/barras, margem, moedas, plano de negócios, estoque, despesas e impostos.',
    },
    study: {
      name: 'Educação e Estudos',
      shortName: 'Estudos',
      description: '12 espaços de aprendizagem: aulas de inglês, gramática, calculadora matemática, flashcards, questionários, cronogramas, provas e leitura.',
    },
    everyday: {
      name: 'Utilitários Diários',
      shortName: 'Utilitários',
      description: '12 utilitários essenciais: calculadoras padrão e científica, idade e datas, conversor de unidades, cronômetro, timer, senhas e leitor QR.',
    },
    entertainment: {
      name: 'Entretenimento e Jogos',
      shortName: 'Diversão',
      description: '11 jogos interativos: charadas, raciocínio, quizzes, piadas do dia, trivia, roleta, palavras, memória e quebra-cabeças.',
    },
    social: {
      name: 'Redes Sociais',
      shortName: 'Social',
      description: '8 estúdios de conteúdo: legendas Instagram e TikTok, descrições YouTube, hashtags agrupadas, bios, nomes de usuário e calendário.',
    },
    developer: {
      name: 'Desenvolvimento e Web',
      shortName: 'Dev',
      description: '9 ferramentas locais de código: formatar e minificar HTML/CSS/JS/JSON, converter cores, meta tags, gradientes CSS e preview HTML seguro.',
    },
    career: {
      name: 'Carreira e Produtividade',
      shortName: 'Carreira',
      description: '10 espaços de carreira: criador de currículo, cartas de candidatura, bios, tarefas, agenda diária, metas, atas de reunião, projetos e hábitos.',
    },
  },
  de: {
    image: {
      name: 'Bild- & Foto-Tools',
      shortName: 'Bilder',
      description: '17 lokale Foto-Tools im Browser: komprimieren, Größe ändern, zuschneiden, Hintergrund entfernen, Collagen, Wasserzeichen und Passfotos.',
    },
    pdf: {
      name: 'PDF- & Dokumenten-Tools',
      shortName: 'PDF & Docs',
      description: '16 lokale PDF- & Word-Tools: zusammenfügen, teilen, komprimieren, PDF/Word/Bilder konvertieren, signieren, schützen und ansehen.',
    },
    design: {
      name: 'Grafikdesign',
      shortName: 'Design',
      description: '15 interaktive Design-Studios: Logos, Poster, Flyer, Einladungen, YouTube-Thumbnails, Banner, Zertifikate und Farbpaletten.',
    },
    wallpaper: {
      name: 'Wallpaper-Studio',
      shortName: 'Wallpaper',
      description: '14 Wallpaper-Maker: KI-Generator, 4K & HD, Smartphone & Desktop, animierte GIFs/Videos, 3D, Verläufe, Natur, Islamisch, Zitate und Collagen.',
    },
    writing: {
      name: 'Schreiben & Sprachen',
      shortName: 'Schreiben',
      description: '13 Schreibwerkzeuge: Grammatikprüfung, Textformatierung, Zusammenfassung, E-Mails, Anschreiben, Geschichten, Übersetzer und Vokabeltrainer.',
    },
    business: {
      name: 'Business & Finanzen',
      shortName: 'Business',
      description: '14 Business-Tools: Rechnungen, Quittungen, Angebote, Gehaltsabrechnung, QR/Barcodes, Margen, Währungen, Inventar und Steuern.',
    },
    study: {
      name: 'Bildung & Studium',
      shortName: 'Studium',
      description: '12 Lernwerkzeuge: Englischkurse, Grammatikübungen, Mathe-Rechner, Lernkarten, Quizze, Stundenpläne und Lese-Timer.',
    },
    everyday: {
      name: 'Alltagswerkzeuge',
      shortName: 'Alltag',
      description: '12 praktische Helfer: Standard- & wissenschaftlicher Rechner, Altersrechner, Einheitenumrechner, Stoppuhr, Timer, Passwörter & QR.',
    },
    entertainment: {
      name: 'Unterhaltung & Spiele',
      shortName: 'Spiele',
      description: '11 interaktive Spiele: Rätsel, Logik-Puzzles, Wissensquiz, Witze, Glücksrad, Wortspiele, Gedächtnistraining und Puzzles.',
    },
    social: {
      name: 'Social Media',
      shortName: 'Social',
      description: '8 Creator-Tools: Instagram- & TikTok-Captions, YouTube-Beschreibungen, Hashtags, Bios, Benutzernamen und Redaktionskalender.',
    },
    developer: {
      name: 'Entwicklung & Web',
      shortName: 'Dev',
      description: '9 lokale Code-Tools: HTML/CSS/JS/JSON formatieren & minifizieren, Farbwähler, Meta-Tags, CSS-Verläufe und sichere HTML-Vorschau.',
    },
    career: {
      name: 'Karriere & Produktivität',
      shortName: 'Karriere',
      description: '10 Karriere-Tools: Lebenslauf-Generator, Bewerbungsschreiben, Aufgaben, Tagesplaner, Ziele, Besprechungsnotizen und Gewohnheiten.',
    },
  },
  it: {
    image: {
      name: 'Strumenti Immagini e Foto',
      shortName: 'Immagini',
      description: '17 strumenti foto privati nel browser: comprimi, ridimensiona, ritaglia, rimuovi sfondo, collage, migliora, filigrana e fototessera.',
    },
    pdf: {
      name: 'Strumenti PDF e Documenti',
      shortName: 'PDF e Docs',
      description: '16 strumenti locali PDF e Word: unisci, dividi, comprimi, converti PDF/Word/Immagini, firma, proteggi e visualizza.',
    },
    design: {
      name: 'Design Grafico',
      shortName: 'Design',
      description: '15 studi creativi interattivi: loghi, poster, volantini, inviti, miniature YouTube, banner, certificati e palette di colori.',
    },
    wallpaper: {
      name: 'Studio Sfondi',
      shortName: 'Sfondi',
      description: '14 creatori di sfondi: generatore AI, 4K e HD, telefono e desktop, sfondi animati GIF/video, 3D, sfumature, natura, islamici, citazioni e collage.',
    },
    writing: {
      name: 'Scrittura e Lingue',
      shortName: 'Scrittura',
      description: '13 strumenti di scrittura: grammatica, formattazione, riassunti, email, lettere, racconti, traduttore e vocabolario.',
    },
    business: {
      name: 'Business e Finanza',
      shortName: 'Business',
      description: '14 studi aziendali: fatture, ricevute, preventivi, buste paga, QR/codici a barre, margini, valute, inventario e tasse.',
    },
    study: {
      name: 'Istruzione e Studio',
      shortName: 'Studio',
      description: '12 strumenti di studio: lezioni di inglese, esercizi di grammatica, calcolatrice matematica, flashcard, quiz e orari.',
    },
    everyday: {
      name: 'Utilità Quotidiane',
      shortName: 'Utilità',
      description: '12 utilità essenziali: calcolatrice standard e scientifica, età e date, convertitore unità, cronometro, timer, password e QR.',
    },
    entertainment: {
      name: 'Intrattenimento e Giochi',
      shortName: 'Giochi',
      description: '11 giochi interattivi: indovinelli, rompicapi logici, quiz, barzellette, ruota della fortuna, giochi di parole, memoria e puzzle.',
    },
    social: {
      name: 'Social Media',
      shortName: 'Social',
      description: '8 strumenti per creator: didascalie Instagram e TikTok, descrizioni YouTube, hashtag, bio, nomi utente e calendario editoriale.',
    },
    developer: {
      name: 'Sviluppo Web e Codice',
      shortName: 'Dev',
      description: '9 strumenti di codice locali: formatta e minimizza HTML/CSS/JS/JSON, converti colori, meta tag, sfumature CSS e anteprima sicura.',
    },
    career: {
      name: 'Carriera e Produttività',
      shortName: 'Carriera',
      description: '10 spazi professionali: creatore di CV, lettere di candidatura, liste attività, agenda giornaliera, obiettivi e abitudini.',
    },
  },
  tr: {
    image: {
      name: 'Görsel ve Fotoğraf Araçları',
      shortName: 'Görseller',
      description: 'Tarayıcıda 17 gizli fotoğraf aracı: sıkıştır, yeniden boyutlandır, kırp, arka planı kaldır, kolaj, iyileştir, filigran ve vesikalık.',
    },
    pdf: {
      name: 'PDF ve Belge Araçları',
      shortName: 'PDF & Belgeler',
      description: '16 yerel PDF ve Word aracı: birleştir, böl, sıkıştır, PDF/Word/Görsel dönüştür, filigran ekle, imzala, şifrele ve oku.',
    },
    design: {
      name: 'Grafik Tasarım',
      shortName: 'Tasarım',
      description: '15 etkileşimli tasarım stüdyosu: logo, afiş, broşür, davetiye, YouTube küçük resmi, afiş, sertifika ve renk paletleri.',
    },
    wallpaper: {
      name: 'Duvar Kağıdı Stüdyosu',
      shortName: 'Duvar Kağıdı',
      description: '14 duvar kağıdı aracı: yapay zeka stüdyosu, 4K & HD, telefon ve masaüstü, canlı GIF/video, 3D, gradyan, doğa, İslami, alıntı ve kolaj.',
    },
    writing: {
      name: 'Yazım ve Dil Araçları',
      shortName: 'Yazım',
      description: '13 yazım aracı: dilbilgisi, metin biçimlendirici, özetleyici, başlıklar, e-posta, ön yazı, hikaye, çevirmen ve kelime geliştirici.',
    },
    business: {
      name: 'İş ve Finans Araçları',
      shortName: 'İş',
      description: '14 iş stüdyosu: fatura, makbuz, QR/barkod, kâr marjı, döviz çevirici, iş planı, kredi, maaş, stok, gider ve vergi hesaplayıcı.',
    },
    study: {
      name: 'Eğitim ve Çalışma',
      shortName: 'Eğitim',
      description: '12 öğrenme alanı: İngilizce dersleri, dilbilgisi alıştırmaları, matematik hesaplayıcı, bilgi kartları, testler, ders programı ve okuma.',
    },
    everyday: {
      name: 'Günlük Araçlar',
      shortName: 'Günlük',
      description: '12 temel araç: standart ve bilimsel hesap makinesi, yaş ve tarih, birim çevirici, kronometre, zamanlayıcı, şifre ve QR tarayıcı.',
    },
    entertainment: {
      name: 'Eğlence ve Oyunlar',
      shortName: 'Eğlence',
      description: '11 etkileşimli oyun: bilmeceler, zeka soruları, testler, günlük fıkralar, bilgi yarışması, şans çarkı, kelime ve hafıza oyunları.',
    },
    social: {
      name: 'Sosyal Medya Araçları',
      shortName: 'Sosyal',
      description: '8 üretici aracı: Instagram ve TikTok açıklamaları, YouTube metinleri, hashtag grupları, biyografiler, kullanıcı adları ve içerik takvimi.',
    },
    developer: {
      name: 'Geliştirici ve Web Araçları',
      shortName: 'Geliştirici',
      description: '9 yerel kod aracı: HTML/CSS/JS/JSON biçimlendirme ve küçültme, renk dönüştürücü, meta etiketler, CSS gradyan ve şifre kontrolü.',
    },
    career: {
      name: 'Kariyer ve Üretkenlik',
      shortName: 'Kariyer',
      description: '10 çalışma alanı: CV oluşturucu, iş başvuru mektubu, yapılacaklar listesi, günlük planlayıcı, hedefler, toplantı notları ve alışkanlıklar.',
    },
  },
  zh: {
    image: {
      name: '图片与照片工具',
      shortName: '图片工具',
      description: '17 款浏览器本地照片处理工具：压缩、调整尺寸、裁剪、去背景、拼图、画质增强、水印与证件照。',
    },
    pdf: {
      name: 'PDF 与文档工具',
      shortName: 'PDF 文档',
      description: '16 款本地 PDF 与 Word 工具：合并、拆分、压缩、转换、水印、电子签名、加密保护与阅读。',
    },
    design: {
      name: '平面设计工作室',
      shortName: '设计',
      description: '15 款交互式创意工作室：Logo、海报、传单、邀请函、YouTube 封面、横幅、证书与配色方案。',
    },
    wallpaper: {
      name: '壁纸制作工作室',
      shortName: '壁纸',
      description: '14 款全功能壁纸制作器：AI 壁纸、4K/HD、手机与桌面壁纸、动态壁纸、3D、渐变、自然、名言与拼贴壁纸。',
    },
    writing: {
      name: '写作与语言工具',
      shortName: '写作',
      description: '13 款实用写作工具：语法检查、文本排版、摘要生成、邮件、求职信、故事创作、翻译与词汇练习。',
    },
    business: {
      name: '商业与财务工具',
      shortName: '商业',
      description: '14 款企业管理工作室：发票、收据、报价单、工资单、二维码/条形码、利润率、汇率换算、库存与税务。',
    },
    study: {
      name: '教育与学习',
      shortName: '学习',
      description: '12 款学习空间：英语课程、语法练习、数学计算器、记忆卡片、测验、课程表与阅读计时器。',
    },
    everyday: {
      name: '日常实用工具',
      shortName: '日常',
      description: '12 款常用小工具：标准与科学计算器、年龄计算、单位换算、秒表、倒计时、密码生成与二维码扫描。',
    },
    entertainment: {
      name: '娱乐与休闲游戏',
      shortName: '娱乐',
      description: '11 款互动小游戏：谜语、逻辑挑战、百科问答、每日笑话、幸运转盘、单词与记忆配对。',
    },
    social: {
      name: '社交媒体运营',
      shortName: '社交',
      description: '8 款创作者工具：Instagram 与 TikTok 文案、YouTube 视频简介、标签组、个人简介、用户名与内容日历。',
    },
    developer: {
      name: '开发与网页工具',
      shortName: '开发',
      description: '9 款本地代码工具：HTML/CSS/JS/JSON 格式化与压缩、颜色转换、Meta 标签、CSS 渐变与安全预览。',
    },
    career: {
      name: '职场与效率工具',
      shortName: '职场',
      description: '10 款效率工作台：简历制作、求职信、待办清单、日程规划、目标追踪、会议纪要与习惯打卡。',
    },
  },
  hi: {
    image: {
      name: 'इमेज और फ़ोटो टूल',
      shortName: 'इमेज',
      description: 'ब्राउज़र में 17 निजी फ़ोटो टूल: कंप्रेस, रीसाइज़, क्रॉप, बैकग्राउंड हटाएं, कोलाज, एन्हांस, वॉटरमार्क और पासपोर्ट फ़ोटो।',
    },
    pdf: {
      name: 'PDF और दस्तावेज़ टूल',
      shortName: 'PDF टूल',
      description: '16 स्थानीय PDF और Word टूल: मर्ज, स्प्लिट, कंप्रेस, कन्वर्ट, वॉटरमार्क, साइन, पासवर्ड सुरक्षा और रीडर।',
    },
    design: {
      name: 'ग्राफ़िक डिज़ाइन',
      shortName: 'डिज़ाइन',
      description: '15 इंटरैक्टिव क्रिएटिव स्टूडियो: लोगो, पोस्टर, फ़्लायर, निमंत्रण कार्ड, YouTube थंबनेल, बैनर, प्रमाणपत्र और रंग पैलेट।',
    },
    wallpaper: {
      name: 'वॉलपेपर स्टूडियो',
      shortName: 'वॉलपेपर',
      description: '14 वॉलपेपर क्रिएटर: AI वॉलपेपर, 4K और HD, फ़ोन व डेस्कटॉप, लाइव वॉलपेपर, 3D, ग्रेडिएंट, प्रकृति, इस्लामी, कोट और कोलाज।',
    },
    writing: {
      name: 'लेखन और भाषा टूल',
      shortName: 'लेखन',
      description: '13 लेखन स्टूडियो: व्याकरण, टेक्स्ट फ़ॉर्मेटर, सारांश, कैप्शन, ईमेल, कवर लेटर, अनुवाद और शब्दावली अभ्यास।',
    },
    business: {
      name: 'बिज़नेस और फ़ाइनेंस',
      shortName: 'बिज़नेस',
      description: '14 व्यावसायिक टूल: इनवॉइस, रसीद, कोटेशन, पेस्लिप, QR/बारकोड, मार्जिन, मुद्रा परिवर्तक, इन्वेंटरी और टैक्स।',
    },
    study: {
      name: 'शिक्षा और अध्ययन',
      shortName: 'अध्ययन',
      description: '12 अध्ययन स्थान: अंग्रेज़ी पाठ, व्याकरण अभ्यास, गणित कैलकुलेटर, फ़्लैशकार्ड, क्विज़, समय-सारणी और रीडिंग टाइमर।',
    },
    everyday: {
      name: 'दैनिक उपयोगिताएँ',
      shortName: 'दैनिक',
      description: '12 ज़रूरी टूल: सामान्य और वैज्ञानिक कैलकुलेटर, आयु कैलकुलेटर, यूनिट कन्वर्टर, स्टॉपवॉच, टाइमर, पासवर्ड और QR।',
    },
    entertainment: {
      name: 'मनोरंजन और खेल',
      shortName: 'मनोरंजन',
      description: '11 इंटरैक्टिव खेल: पहेलियाँ, लॉजिक पज़ल, क्विज़, चुटकुले, स्पिन व्हील, शब्द और मेमोरी मैच।',
    },
    social: {
      name: 'सोशल मीडिया टूल',
      shortName: 'सोशल',
      description: '8 क्रिएटर टूल: Instagram और TikTok कैप्शन, YouTube विवरण, हैशटैग, बायो, यूज़रनेम और कंटेंट कैलेंडर।',
    },
    developer: {
      name: 'डेवलपर और वेब टूल',
      shortName: 'डेव टूल',
      description: '9 स्थानीय कोड टूल: HTML/CSS/JS/JSON फ़ॉर्मेटर व मिनिफ़ायर, कलर कन्वर्टर, मेटा टैग, CSS ग्रेडिएंट और सुरक्षित प्रीव्यू।',
    },
    career: {
      name: 'करियर और उत्पादकता',
      shortName: 'करियर',
      description: '10 प्रोफ़ेशनल टूल: CV बिल्डर, आवेदन पत्र, टू-डू सूची, दैनिक प्लानर, लक्ष्य ट्रैकर, मीटिंग नोट्स और आदतें।',
    },
  },
  id: {
    image: {
      name: 'Alat Gambar & Foto',
      shortName: 'Gambar',
      description: '17 alat foto privat di browser: kompres, ubah ukuran, potong, hapus latar belakang, kolase, perjelas, watermark, dan foto paspor.',
    },
    pdf: {
      name: 'Alat PDF & Dokumen',
      shortName: 'PDF & Dokumen',
      description: '16 alat lokal PDF & Word: gabung, pisah, kompres, konversi PDF/Word/Gambar, watermark, tanda tangan, proteksi kata sandi, dan baca.',
    },
    design: {
      name: 'Desain Grafis',
      shortName: 'Desain',
      description: '15 studio desain interaktif: buat logo, poster, selebaran, undangan, thumbnail YouTube, spanduk, sertifikat, dan palet warna.',
    },
    wallpaper: {
      name: 'Studio Wallpaper',
      shortName: 'Wallpaper',
      description: '14 pembuat wallpaper: studio AI, 4K & HD, ponsel & desktop, animasi GIF/video, 3D, gradien, alam, Islami, estetik, kutipan, dan kolase.',
    },
    writing: {
      name: 'Menulis & Bahasa',
      shortName: 'Menulis',
      description: '13 alat menulis: pemeriksa tata bahasa, pemformat teks, peringkas, caption, tagar, email, surat lamaran, cerita, penerjemah, dan kosakata.',
    },
    business: {
      name: 'Alat Bisnis & Keuangan',
      shortName: 'Bisnis',
      description: '14 studio bisnis: faktur, kuitansi, QR code, margin laba, konverter mata uang, rencana bisnis, pinjaman, gaji, stok, dan pajak.',
    },
    study: {
      name: 'Pendidikan & Belajar',
      shortName: 'Belajar',
      description: '12 ruang belajar: pelajaran bahasa Inggris, latihan tata bahasa, kalkulator matematika, flashcard, kuis, jadwal belajar, dan membaca.',
    },
    everyday: {
      name: 'Utilitas Sehari-hari',
      shortName: 'Harian',
      description: '12 alat harian: kalkulator standar & ilmiah, usia & tanggal, konverter satuan, stopwatch, timer, generator sandi, kalender & QR.',
    },
    entertainment: {
      name: 'Hiburan & Permainan',
      shortName: 'Hiburan',
      description: '11 permainan interaktif: teka-teki, asah otak, kuis seru, lelucon harian, trivia, roda putar acak, permainan kata, memori & puzzle.',
    },
    social: {
      name: 'Alat Media Sosial',
      shortName: 'Sosial',
      description: '8 studio kreator: caption Instagram & TikTok, deskripsi YouTube, tagar, bio profil, generator username, ide konten & kalender.',
    },
    developer: {
      name: 'Alat Pengembang & Situs Web',
      shortName: 'Pengembang',
      description: '9 alat kode lokal: format & minify HTML/CSS/JS/JSON, konverter warna, meta tag, gradien CSS, pratinjau HTML aman, dan cek sandi.',
    },
    career: {
      name: 'Karier & Produktivitas',
      shortName: 'Karier',
      description: '10 ruang kerja karier: pembuat CV, surat lamaran kerja, bio profesional, daftar tugas, perencana harian, target, catatan rapat & kebiasaan.',
    },
  },
  ja: {
    image: {
      name: '画像・写真ツール',
      shortName: '画像',
      description: 'ブラウザ上で安全に使える17種の写真ツール：圧縮、リサイズ、切り抜き、背景透過、コラージュ、補正、透かし、証明写真。',
    },
    pdf: {
      name: 'PDF・ドキュメントツール',
      shortName: 'PDF・文書',
      description: 'ローカルで動く16種のPDF・Wordツール：結合、分割、圧縮、PDF/Word/画像変換、透かし、電子署名、暗号化、閲覧。',
    },
    design: {
      name: 'グラフィックデザイン',
      shortName: 'デザイン',
      description: '15種のインタラクティブスタジオ：ロゴ、ポスター、チラシ、招待状、YouTubeサムネイル、バナー、賞状、配色パレットを作成。',
    },
    wallpaper: {
      name: '壁紙スタジオ',
      shortName: '壁紙',
      description: '14種の壁紙メーカー：AI生成、4K・HD、スマホ＆PC、動くGIF/動画壁紙、3D、グラデーション、自然、名言、コラージュ壁紙。',
    },
    writing: {
      name: 'ライティング・言語',
      shortName: '文章・言語',
      description: '13種の実用文章ツール：英文法チェック、テキスト整形、要約、キャプション、メール、志望動機書、翻訳、語彙力強化。',
    },
    business: {
      name: 'ビジネス・財務ツール',
      shortName: 'ビジネス',
      description: '14種の業務ツール：請求書、領収書、QRコード、利益率、通貨換算、事業計画、ローン計算、給与、在庫、経費、税金計算。',
    },
    study: {
      name: '教育・学習',
      shortName: '学習',
      description: '12種の学習スタジオ：英語学習、文法演習、数学電卓、単語カード、クイズメーカー、時間割、学習計画、読解練習。',
    },
    everyday: {
      name: '日常ユーティリティ',
      shortName: '日常',
      description: '12種の基本ツール：電卓＆関数電卓、年齢・日数計算、単位変換、ストップウォッチ、タイマー、パスワード生成、カレンダー＆QR。',
    },
    entertainment: {
      name: 'エンタメ・ゲーム',
      shortName: 'エンタメ',
      description: '11種のミニゲーム：なぞなぞ、脳トレ、楽しい診断クイズ、ジョーク、トリビア、ルーレット、ワードゲーム、記憶・パズル。',
    },
    social: {
      name: 'SNS・クリエイターツール',
      shortName: 'SNS',
      description: '8種のSNS制作スタジオ：Instagram・TikTokキャプション、YouTube概要欄、ハッシュタグ、プロフィール文、投稿カレンダー。',
    },
    developer: {
      name: '開発・Web制作ツール',
      shortName: '開発',
      description: '9種のローカルコードツール：HTML/CSS/JS/JSON整形＆圧縮、カラーコード変換、メタタグ、CSSグラデーション、安全プレビュー。',
    },
    career: {
      name: 'キャリア・生産性',
      shortName: 'キャリア',
      description: '10種の仕事効率化ツール：履歴書ビルダー、応募書類、ToDoリスト、デイリープランナー、目標管理、議事録、習慣トラッカー。',
    },
  },
  ko: {
    image: {
      name: '이미지 및 사진 도구',
      shortName: '이미지',
      description: '브라우저에서 비공개로 실행되는 17가지 사진 도구: 압축, 크기 조정, 자르기, 배경 제거, 콜라주, 보정, 워터마크 및 증명사진.',
    },
    pdf: {
      name: 'PDF 및 문서 도구',
      shortName: 'PDF·문서',
      description: '16가지 로컬 PDF 및 Word 도구: 병합, 분할, 압축, PDF/Word/이미지 변환, 워터마크, 전자서명, 암호 보호 및 뷰어.',
    },
    design: {
      name: '그래픽 디자인',
      shortName: '디자인',
      description: '15가지 인터랙티브 디자인 스튜디오: 로고, 포스터, 전단지, 초대장, YouTube 썸네일, 배너, 수료증 및 색상 팔레트 제작.',
    },
    wallpaper: {
      name: '배경화면 스튜디오',
      shortName: '배경화면',
      description: '14가지 배경화면 제작기: AI 스튜디오, 4K 및 HD, 모바일/데스크톱, 라이브 GIF/비디오, 3D, 그라데이션, 자연, 명언 및 콜라주.',
    },
    writing: {
      name: '글쓰기 및 언어',
      shortName: '글쓰기',
      description: '13가지 실용 글쓰기 도구: 문법 검사, 텍스트 서식, 요약기, 캡션, 해시태그, 이메일, 자기소개서, 스토리, 번역 및 어휘 학습.',
    },
    business: {
      name: '비즈니스 및 금융 도구',
      shortName: '비즈니스',
      description: '14가지 비즈니스 도구: 청구서, 영수증, QR 코드, 수익률 계산, 환율 계산기, 사업 계획서, 대출·급여·재고·지출 및 세금 관리.',
    },
    study: {
      name: '교육 및 학습',
      shortName: '학습',
      description: '12가지 학습 공간: 영어 학습 센터, 문법 연습, 수학 계산기, 플래시카드, 퀴즈 메이커, 시간표, 학습 플래너 및 독해 연습.',
    },
    everyday: {
      name: '일상 유틸리티',
      shortName: '일상',
      description: '12가지 필수 도구: 일반 및 공학용 계산기, 나이·날짜 계산, 단위 변환기, 스톱워치, 타이머, 비밀번호 생성기, 캘린더 및 QR.',
    },
    entertainment: {
      name: '엔터테인먼트 및 게임',
      shortName: '엔터테인먼트',
      description: '11가지 인터랙티브 게임: 수수께끼, 두뇌 퍼즐, 재미있는 퀴즈, 오늘의 유머, 상식 퀴즈, 룰렛 돌리기, 단어·기억력 게임.',
    },
    social: {
      name: '소셜 미디어 도구',
      shortName: '소셜',
      description: '8가지 크리에이터 도구: Instagram·TikTok 캡션, YouTube 설명, 해시태그 조합, 프로필 소개글, 아이디 추천 및 콘텐츠 캘린더.',
    },
    developer: {
      name: '개발자 및 웹사이트 도구',
      shortName: '개발',
      description: '9가지 로컬 코드 도구: HTML/CSS/JS/JSON 포맷·압축, 색상 코드 변환, 메타 태그, CSS 그라데이션, HTML 미리보기 및 보안 검사.',
    },
    career: {
      name: '커리어 및 생산성',
      shortName: '커리어',
      description: '10가지 업무 생산성 도구: 이력서 빌더, 입사 지원서, 할 일 목록, 일일 플래너, 목표 추적기, 회의록, 체크리스트 및 습관 추적.',
    },
  },
};
