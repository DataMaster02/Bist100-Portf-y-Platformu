"""
Tüm BIST hisseleri — şirket adı ve sektör bilgileriyle
"""

# Sembol listesi (TradingView'dan gelen tüm BIST hisseleri)
ALL_BIST_SYMBOLS = [
    "THYAO","SISE","EREGL","KCHOL","TUPRS","AKBNK","GARAN","YKBNK","VAKBN","HALKB",
    "FROTO","TOASO","ARCLK","BIMAS","MGROS","SAHOL","KOZAA","KOZAL","EKGYO","EMLAK",
    "PETKM","ASELS","TCELL","TTKOM","ENKAI","CIMSA","AKSEN","ZOREN","SODA","TRKCM",
    "ISCTR","ALARK","DOHOL","IHLAS","VESBE","LOGO","NETAS","AGHOL","TAVHL","PGSUS",
    "TTRAK","TKFEN","OTKAR","SOKM","GUBRF","BRISA","ANACM","AEFES","TATGD","ULUSE",
    "KARTN","DEVA","SELEC","VESTL","KRDMD","ODAS","ALFAS","ALBRK","ALKIM","AVOD",
    "AVGYO","AYEN","BAGFS","BANVT","BERA","BIOEN","BRYAT","BSOKE","BTCIM","BUCIM",
    "CANTE","CLEBI","CVKMD","DOAS","EGEEN","EKIZ","EMKEL","ENJSA","FENER","GABOR",
    "GEDIK","GEDZA","GEREL","GLYHO","GMTAS","GOODY","GOZDE","GRSEL","GWIND","HEKTS",
    "HILAL","HLGYO","HZNDR","ICBCT","IDAS","IHEVA","IHGZT","IHYAY","INDES","IPEKE",
    "ISDMR","ISFIN","ISGSY","ISGYO","ISYAT","ITTFK","JANTS","KAPLM","KAREL","KATMR",
    "KBORU","KERVT","KGYO","KLGYO","KLKIM","KNFRT","KONYA","KORDS","KRSTL","KUTPO",
    "LRSHO","MAALT","MAGEN","MAHDR","MAKTK","MANGO","MAVSG","MEDTR","MEGAP","MEKAG",
    "MERCN","MERIT","METRO","METUR","MIATK","MIPAZ","MNDRS","MNDTR","MOBTL","MPARK",
    "MRGYO","MRSHL","MSGYO","MTRKS","MZHLD","NATEN","NIBAS","NTTUR","NUGYO","NUHCM",
    "ONCSM","ORCAY","ORGE","ORMA","OSMEN","OSTIM","OYAKC","OYLUM","OZGYO","PARSN",
    "PENGD","PENTA","PETUN","PKART","PKENT","PLTUR","PNLSN","POLHO","POLYP","PRKAB",
    "PRKME","PRZMA","QNBFB","QNBFL","RALYH","RAYSG","RHEAG","RODRG","ROYAL","RUBNS",
    "RYGYO","SAFKR","SAMAT","SANEL","SANFM","SANKO","SARKY","SASA","SAYAS","SEGYO",
    "SEKFK","SEKUR","SELGD","SELVA","SEYKM","SILVR","SKTAS","SMART","SNGYO","SNKRN",
    "SONME","SRVGY","SUMAS","SUWEN","TBORG","TCKRC","TDGYO","TEKTU","TETMT","TGSAS",
    "TKFEN","TLMAN","TMPOL","TRCAS","TRGYO","TSGYO","TUKAS","TUREX","TURGG","TURSG",
    "ULUFA","ULUUN","UMPAS","UNLU","USAK","VAKFN","VAKKO","VANGD","VBTYZ","VERUS",
    "VKFYO","VRGYO","YAPRK","YATAS","YBTAS","YGYO","YKSLN","YLGYO","YMTAS","YNTKR",
    "YONGA","YOYGD","YSMO","YTEKS","YUGYO","YUNSA","YYAPI","ZEDUR","ZEREN","NETCD",
    "NUHCM","REEDR","MARKA","EMPAE","OZSUB","EFOR","ENSRI","GUNDG","YESIL","ASTOR",
    "ASUZU","ATAGY","ATAKP","ATEKS","ATLAS","AVHOL","AVTUR","AYES","AZSYA","BAKAB",
]

ALL_BIST_SYMBOLS = sorted(list(set(ALL_BIST_SYMBOLS)))

# Kapsamlı şirket bilgileri — isim, sektör, baz fiyat
COMPANY_INFO = {
    # ── Bankacılık ──────────────────────────────────────────────────────────────
    "AKBNK": {"name":"Akbank T.A.Ş.",                    "sector":"Bankacılık",       "base_price":73.60},
    "GARAN": {"name":"Garanti BBVA",                      "sector":"Bankacılık",       "base_price":135.10},
    "YKBNK": {"name":"Yapı Kredi Bankası",                "sector":"Bankacılık",       "base_price":34.78},
    "VAKBN": {"name":"Vakıfbank",                         "sector":"Bankacılık",       "base_price":32.28},
    "HALKB": {"name":"Halkbank",                          "sector":"Bankacılık",       "base_price":38.74},
    "ISCTR": {"name":"İş Bankası (C)",                    "sector":"Bankacılık",       "base_price":18.50},
    "ALBRK": {"name":"Albaraka Türk",                     "sector":"Bankacılık",       "base_price":12.40},
    "ICBCT": {"name":"ICBC Turkey Bank",                  "sector":"Bankacılık",       "base_price":8.20},
    "QNBFB": {"name":"QNB Finansbank",                    "sector":"Bankacılık",       "base_price":15.80},
    "TGBAO": {"name":"TGB Finansal",                      "sector":"Bankacılık",       "base_price":5.40},

    # ── Holding ─────────────────────────────────────────────────────────────────
    "KCHOL": {"name":"Koç Holding A.Ş.",                  "sector":"Holding",          "base_price":194.50},
    "SAHOL": {"name":"Sabancı Holding",                   "sector":"Holding",          "base_price":92.55},
    "DOHOL": {"name":"Doğan Holding",                     "sector":"Holding",          "base_price":12.80},
    "AGHOL": {"name":"AG Anadolu Grubu Holding",          "sector":"Holding",          "base_price":38.20},
    "ALARK": {"name":"Alarko Holding",                    "sector":"Holding",          "base_price":88.20},
    "IHLAS": {"name":"İhlas Holding",                     "sector":"Holding",          "base_price":8.90},
    "TKFEN": {"name":"Tekfen Holding",                    "sector":"Holding",          "base_price":98.50},
    "POLHO": {"name":"Polisan Holding",                   "sector":"Holding",          "base_price":42.30},
    "SANKO": {"name":"Sanko Holding",                     "sector":"Holding",          "base_price":68.50},
    "TURSG": {"name":"Türkiye Sigorta",                   "sector":"Holding",          "base_price":32.40},

    # ── Havacılık & Ulaşım ───────────────────────────────────────────────────────
    "THYAO": {"name":"Türk Hava Yolları",                 "sector":"Havacılık",        "base_price":289.50},
    "PGSUS": {"name":"Pegasus Havayolları",               "sector":"Havacılık",        "base_price":845.00},
    "TAVHL": {"name":"TAV Havalimanları",                 "sector":"Havalimanı",       "base_price":198.00},
    "CLEBI": {"name":"Çelebi Hava Servisi",               "sector":"Havacılık",        "base_price":285.00},
    "ASUZU": {"name":"Anadolu Isuzu",                     "sector":"Otomotiv",         "base_price":185.00},

    # ── Otomotiv ────────────────────────────────────────────────────────────────
    "FROTO": {"name":"Ford Otomotiv San.",                 "sector":"Otomotiv",         "base_price":1090.00},
    "TOASO": {"name":"Tofaş Otomobil Fab.",               "sector":"Otomotiv",         "base_price":310.25},
    "ARCLK": {"name":"Arçelik A.Ş.",                      "sector":"Beyaz Eşya",       "base_price":117.00},
    "VESBE": {"name":"Vestel Beyaz Eşya",                 "sector":"Beyaz Eşya",       "base_price":145.00},
    "VESTL": {"name":"Vestel Elektronik",                 "sector":"Elektronik",       "base_price":58.40},
    "TTRAK": {"name":"Türk Traktör",                      "sector":"Otomotiv",         "base_price":845.00},
    "OTKAR": {"name":"Otokar",                            "sector":"Savunma/Otomotiv", "base_price":2850.00},
    "BRISA": {"name":"Brisa Bridgestone",                 "sector":"Otomotiv",         "base_price":285.00},
    "JANTS": {"name":"Jant-San",                          "sector":"Otomotiv",         "base_price":42.30},

    # ── Enerji ──────────────────────────────────────────────────────────────────
    "TUPRS": {"name":"Tüpraş",                            "sector":"Enerji/Rafineri",  "base_price":253.25},
    "AKSEN": {"name":"Aksa Enerji",                       "sector":"Enerji",           "base_price":77.95},
    "ZOREN": {"name":"Zorlu Enerji",                      "sector":"Enerji",           "base_price":2.90},
    "ENKAI": {"name":"Enka İnşaat",                       "sector":"İnşaat/Enerji",    "base_price":92.95},
    "ODAS":  {"name":"Odaş Elektrik",                     "sector":"Enerji",           "base_price":28.50},
    "ENJSA": {"name":"Enerjisa Enerji",                   "sector":"Enerji",           "base_price":45.20},
    "AYEN":  {"name":"Aydem Yenilenebilir Enerji",        "sector":"Enerji",           "base_price":18.60},
    "GWIND": {"name":"Galata Wind Enerji",                "sector":"Enerji",           "base_price":38.40},
    "NATEN": {"name":"Naturel Enerji",                    "sector":"Enerji",           "base_price":12.80},
    "ULUSE": {"name":"Ulusoy Elektrik",                   "sector":"Enerji",           "base_price":285.00},
    "ZEDUR": {"name":"Zedur Enerji",                      "sector":"Enerji",           "base_price":18.40},

    # ── Perakende & Gıda ────────────────────────────────────────────────────────
    "BIMAS": {"name":"BİM Birleşik Mağazalar",            "sector":"Perakende",        "base_price":692.00},
    "MGROS": {"name":"Migros Ticaret",                    "sector":"Perakende",        "base_price":584.00},
    "SOKM":  {"name":"Şok Marketler",                     "sector":"Perakende",        "base_price":68.40},
    "AEFES": {"name":"Anadolu Efes Biracılık",            "sector":"Gıda/İçecek",      "base_price":168.50},
    "TATGD": {"name":"Tat Gıda",                          "sector":"Gıda",             "base_price":48.20},
    "BANVT": {"name":"Banvit",                            "sector":"Gıda",             "base_price":78.50},
    "PENGD": {"name":"Penguen Gıda",                      "sector":"Gıda",             "base_price":32.40},
    "TUKAS": {"name":"Tukaş Gıda",                        "sector":"Gıda",             "base_price":22.80},
    "PETUN": {"name":"Pınar Et ve Un",                    "sector":"Gıda",             "base_price":45.60},
    "TBORG": {"name":"Türk Tuborg",                       "sector":"Gıda/İçecek",      "base_price":285.00},
    "KNFRT": {"name":"Konfrut Gıda",                      "sector":"Gıda",             "base_price":12.40},
    "KRVGD": {"name":"Kerevitaş Gıda",                    "sector":"Gıda",             "base_price":28.50},
    "MAALT": {"name":"Mahmut Altınoğlu",                  "sector":"Gıda",             "base_price":42.30},
    "TATGD": {"name":"Tat Gıda San.",                     "sector":"Gıda",             "base_price":48.20},

    # ── Cam & Malzeme ───────────────────────────────────────────────────────────
    "SISE":  {"name":"Şişecam A.Ş.",                      "sector":"Cam",              "base_price":44.26},
    "TRKCM": {"name":"Trakya Cam",                        "sector":"Cam",              "base_price":42.49},
    "ANACM": {"name":"Anadolu Cam",                       "sector":"Cam",              "base_price":32.80},

    # ── Çelik & Madencilik ───────────────────────────────────────────────────────
    "EREGL": {"name":"Ereğli Demir Çelik",                "sector":"Demir/Çelik",      "base_price":27.90},
    "KRDMD": {"name":"Kardemir (D)",                      "sector":"Demir/Çelik",      "base_price":18.20},
    "KOZAA": {"name":"Koza Anadolu Metal",                "sector":"Madencilik",       "base_price":201.44},
    "KOZAL": {"name":"Koza Altın İşletmeleri",            "sector":"Madencilik/Altın", "base_price":1804.97},
    "ISDMR": {"name":"İskenderun Demir Çelik",            "sector":"Demir/Çelik",      "base_price":12.80},
    "CVKMD": {"name":"CVK Madencilik",                    "sector":"Madencilik",       "base_price":8.40},

    # ── Kimya & Petrokimya ───────────────────────────────────────────────────────
    "PETKM": {"name":"Petkim",                            "sector":"Kimya",            "base_price":20.32},
    "SODA":  {"name":"Soda Sanayii",                      "sector":"Kimya",            "base_price":79.68},
    "GUBRF": {"name":"Gübre Fabrikaları",                 "sector":"Kimya/Gübre",      "base_price":148.50},
    "ALKIM": {"name":"Alkim Kimya",                       "sector":"Kimya",            "base_price":185.00},
    "SASA":  {"name":"Sasa Polyester",                    "sector":"Kimya",            "base_price":42.30},
    "DEVA":  {"name":"Deva Holding (İlaç)",               "sector":"İlaç",             "base_price":68.40},
    "SELEC": {"name":"Selçuk Ecza Deposu",                "sector":"İlaç/Dağıtım",     "base_price":125.00},

    # ── İnşaat & GYO ────────────────────────────────────────────────────────────
    "EKGYO": {"name":"Emlak Konut GYO",                   "sector":"GYO",              "base_price":20.16},
    "EMLAK": {"name":"Emlak Konut",                       "sector":"GYO",              "base_price":13.88},
    "ISGYO": {"name":"İş GYO",                            "sector":"GYO",              "base_price":12.40},
    "KGYO":  {"name":"Kiler GYO",                         "sector":"GYO",              "base_price":8.60},
    "MRGYO": {"name":"Martı GYO",                         "sector":"GYO",              "base_price":6.80},
    "NUGYO": {"name":"Nurol GYO",                         "sector":"GYO",              "base_price":5.40},
    "RYGYO": {"name":"Reysaş GYO",                        "sector":"GYO",              "base_price":18.60},
    "VRGYO": {"name":"Vakıf GYO",                         "sector":"GYO",              "base_price":14.20},
    "NUHCM": {"name":"Nuh Çimento",                       "sector":"Çimento",          "base_price":48.20},
    "CIMSA": {"name":"Çimsa Çimento",                     "sector":"Çimento",          "base_price":49.90},
    "BSOKE": {"name":"Batısöke Çimento",                  "sector":"Çimento",          "base_price":22.40},
    "BUCIM": {"name":"Bursa Çimento",                     "sector":"Çimento",          "base_price":18.60},
    "BTCIM": {"name":"Bolu Çimento",                      "sector":"Çimento",          "base_price":42.30},
    "KONYA": {"name":"Konya Çimento",                     "sector":"Çimento",          "base_price":285.00},

    # ── Telekomünikasyon ────────────────────────────────────────────────────────
    "TCELL": {"name":"Turkcell",                          "sector":"Telekomünikasyon", "base_price":106.60},
    "TTKOM": {"name":"Türk Telekom",                      "sector":"Telekomünikasyon", "base_price":59.15},
    "NETAS": {"name":"Netaş Telekomünikasyon",            "sector":"Teknoloji",        "base_price":48.70},
    "NETCD": {"name":"Netcad Yazılım",                    "sector":"Teknoloji",        "base_price":154.00},
    "LOGO":  {"name":"Logo Yazılım",                      "sector":"Yazılım",          "base_price":285.00},
    "INDES": {"name":"İndeks Bilgisayar",                 "sector":"Teknoloji",        "base_price":185.00},
    "KAREL": {"name":"Karel Elektronik",                  "sector":"Teknoloji",        "base_price":68.40},
    "VBTYZ": {"name":"VBT Yazılım",                       "sector":"Yazılım",          "base_price":22.80},
    "SMART": {"name":"Smart Güneş Enerjisi",              "sector":"Teknoloji",        "base_price":18.60},

    # ── Savunma ─────────────────────────────────────────────────────────────────
    "ASELS": {"name":"Aselsan Elektronik",                "sector":"Savunma",          "base_price":338.75},
    "RODRG": {"name":"Roketsan",                          "sector":"Savunma",          "base_price":285.00},

    # ── Tekstil ─────────────────────────────────────────────────────────────────
    "SKTAS": {"name":"Söktaş Tekstil",                    "sector":"Tekstil",          "base_price":32.40},
    "YUNSA": {"name":"Yünsa Yünlü San.",                  "sector":"Tekstil",          "base_price":48.20},
    "SUWEN": {"name":"Süwen İç Giyim",                    "sector":"Tekstil",          "base_price":28.60},
    "MNDRS": {"name":"Menderes Tekstil",                  "sector":"Tekstil",          "base_price":12.40},
    "YTEKS": {"name":"Yünsa Tekstil",                     "sector":"Tekstil",          "base_price":18.60},
    "ATEKS": {"name":"Altınyıldız Tekstil",               "sector":"Tekstil",          "base_price":85.00},

    # ── Diğer ───────────────────────────────────────────────────────────────────
    "ASTOR": {"name":"Astor Enerji",                      "sector":"Enerji",           "base_price":119.40},
    "REEDR": {"name":"Reeder Teknoloji",                  "sector":"Teknoloji",        "base_price":8.93},
    "MARKA": {"name":"Marka Yatırım Holding",             "sector":"Holding",          "base_price":35.42},
    "EMPAE": {"name":"Empa Elektronik San.",              "sector":"Elektronik",       "base_price":46.20},
    "OZSUB": {"name":"Özsu Balık Üretim",                 "sector":"Gıda",             "base_price":22.16},
    "EFOR":  {"name":"Efor Yatırım Sanayi",               "sector":"Sanayi",           "base_price":11.28},
    "ENSRI": {"name":"Ensari Sinai Yatırım",              "sector":"Sanayi",           "base_price":30.70},
    "GUNDG": {"name":"Gündoğdu Gıda",                     "sector":"Gıda",             "base_price":647.50},
    "YESIL": {"name":"Yeşil Yatırım Holding",             "sector":"Holding",          "base_price":1.46},
    "VERUS": {"name":"Verusa Holding",                    "sector":"Holding",          "base_price":396.00},
    "KARTN": {"name":"Kartonsan",                         "sector":"Kağıt/Ambalaj",    "base_price":1450.00},
    "ALFAS": {"name":"Alfa Solar Enerji",                 "sector":"Enerji",           "base_price":68.40},
    "AYEN":  {"name":"Aydem Yenilenebilir",               "sector":"Enerji",           "base_price":18.60},
}