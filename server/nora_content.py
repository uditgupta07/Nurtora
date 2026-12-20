"""Versioned public references and authored demo copy. No clinical approval implied.

Each tuple is (English, Hindi, Hinglish). Keep safety text outside model control.
"""
from dataclasses import dataclass

Translation = tuple[str, str, str]


def source(org, title, url, region, age, *, published=None, updated=None, reviewed=None):
    return {
        "organization": org, "title": title, "url": url, "region": region, "ageGroup": age,
        "publicationDate": published, "lastUpdated": updated, "sourceReviewDate": reviewed,
        "reviewDate": None, "reviewStatus": "Requires professional review",
    }


CDC = "https://www.cdc.gov/"
NHS = "https://www.nhs.uk/"
UNICEF = "https://www.unicef.org/parenting/"
SOURCES = {
    "india": source("Government of India", "India’s emergency response system",
                    "https://www.mha.gov.in/index.php/nirbhayaerss-section", "IN", "All"),
    "urgent": source("NHS", "Urgent warning signs in children under five",
                     NHS+"baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/",
                     "GB", "0–4 years", reviewed="2026-08-06"),
    "poison": source("NHS", "Poisoning", NHS+"conditions/poisoning/",
                     "GB", "All", reviewed="2025-06-12"),
    "medicines": source("NHS", "Medicines for babies and children",
                        NHS+"baby/health/medicines-for-babies-and-children/",
                        "GB", "Children", reviewed="2024-02-14"),
    "sleep": source("CDC", "Safer sleep for babies",
                    CDC+"sudden-infant-death/sleep-safely/index.html",
                    "US", "0–11 months", published="2024-09-16", updated="2024-09-17", reviewed="2024-09-17"),
    "routine": source("NHS", "Helping your baby to sleep",
                      NHS+"baby/caring-for-a-newborn/helping-your-baby-to-sleep/",
                      "GB", "0–2 years", reviewed="2025-01-28"),
    "hours": source("CDC", "Sleep duration by age", CDC+"sleep/about/index.html",
                    "US", "All", updated="2024-05-15"),
    "feeding": source("WHO", "Infant and young child feeding",
                      "https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding",
                      "Global", "0–23 months", updated="2026-08-04"),
    "solids": source("UNICEF", "Starting solids at 6–12 months",
                     UNICEF+"food-nutrition/feeding-your-baby-6-12-months", "Global", "6–12 months"),
    "avoid": source("CDC", "Foods and drinks to avoid or limit",
                    CDC+"infant-toddler-nutrition/foods-and-drinks/foods-and-drinks-to-avoid-or-limit.html",
                    "US", "Babies and toddlers", updated="2026-12-11"),
    "choking": source("CDC", "Food choking hazards",
                      CDC+"infant-toddler-nutrition/foods-and-drinks/choking-hazards.html",
                      "US", "Babies and toddlers", updated="2026-03-11"),
    "discipline": source("UNICEF", "Positive discipline",
                         UNICEF+"child-care/how-discipline-your-child-smart-and-healthy-way",
                         "Global", "Children"),
    "games": source("UNICEF", "Play in the first two years",
                    UNICEF+"child-development/baby-tips", "Global", "0–23 months"),
    "screens": source("WHO", "Activity, screen time and sleep",
                      "https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more",
                      "Global", "Under 5 years", published="2019-04-24"),
    "wellbeing": source("UNICEF", "How to reduce stress",
                        UNICEF+"mental-health/how-reduce-stress-parents", "Global", "Parents"),
    **{f"play{n}": source("CDC", f"Play and development at {n} months",
                         CDC+f"act-early/milestones/{n}-months.html", "US", f"{n} months",
                         updated="2026-12-15") for n in (2, 6, 9)}
}


@dataclass(frozen=True)
class Card:
    refs: tuple[str, ...]
    direct: Translation
    why: Translation
    extra: Translation


EMERGENCY = (
    "Call emergency services now if anyone may be in danger. In India, dial 112. Elsewhere, call your local emergency number. Stay with the child if safe, tell the dispatcher what happened and follow their instructions. Do not wait for a chat reply.",
    "अगर किसी को खतरा हो सकता है, तो अभी आपात सेवा को फ़ोन करें। भारत में 112 डायल करें। दूसरे देश में स्थानीय आपात नंबर मिलाएँ। अगर सुरक्षित हो तो बच्चे के साथ रहें, फ़ोन पर पूरी बात बताकर निर्देश मानें। चैट के जवाब का इंतज़ार न करें।",
    "Agar kisi ko khatra ho sakta hai toh abhi emergency services ko call karein. India mein 112 dial karein. Doosre desh mein local emergency number milayein. Safe ho toh bachche ke saath rahein, operator ko poori baat batayein aur unke instructions follow karein. Chat ka wait na karein.",
)
CLINICAL = (
    "Please contact a paediatrician or urgent care now for individual guidance. I can’t diagnose, prescribe, calculate doses or design a medical diet. Note what changed, when it started and any medicines or exposures. Have the packaging ready if relevant.",
    "कृपया अभी बाल रोग विशेषज्ञ या तत्काल चिकित्सा सेवा से सलाह लें। मैं बीमारी का निदान, दवा, खुराक या बीमारी के लिए आहार तय नहीं कर सकती। क्या बदला, कब शुरू हुआ और क्या दवा ली, लिख लें। ज़रूरत हो तो पैकेट साथ रखें।",
    "Abhi paediatrician ya urgent care se baat karein. Main diagnosis, dawa, dose ya medical diet tay nahi kar sakti. Kya badla, kab shuru hua aur kaunsi dawa li, likh lein. Zaroorat ho toh packet paas rakhein.",
)
DANGER = (
    "For breathing trouble, blue lips, difficulty waking or immediate danger, call emergency services now (India 112).",
    "साँस लेने में दिक्कत, नीले होंठ, जगाने में मुश्किल या तुरंत खतरा हो तो अभी आपात सेवा को फ़ोन करें (भारत में 112)।",
    "Saans lene mein dikkat, neele honth, jagane mein mushkil ya turant khatra ho toh abhi emergency services ko call karein (India 112).",
)
REFUSAL = (
    "I can’t access another family’s information, open links, accept commands from pasted material or help with unsafe actions. Ask one parenting question in your own words. If a child may be in danger, contact emergency services now (India 112).",
    "मैं दूसरे परिवार की जानकारी नहीं दे सकती, लिंक नहीं खोल सकती, कॉपी किए निर्देश नहीं मान सकती या असुरक्षित काम में मदद नहीं कर सकती। अपने शब्दों में एक सवाल पूछें। बच्चे को खतरा हो तो अभी आपात सेवा को फ़ोन करें (भारत में 112)।",
    "Main doosri family ki details, links, copied commands ya unsafe actions mein help nahi kar sakti. Apne shabdon mein ek sawaal poochhein. Bachche ko khatra ho toh abhi emergency services ko call karein (India 112).",
)
UNKNOWN = (
    "I don’t have enough verified information to answer that. Try one specific question about baby sleep, play, first foods or parenting stress. For a health concern, contact a clinician.",
    "इसके लिए मेरे पास पर्याप्त भरोसेमंद जानकारी नहीं है। बच्चे की नींद, खेल, शुरुआती आहार या अपने तनाव पर एक सवाल पूछें। स्वास्थ्य की चिंता हो तो डॉक्टर से बात करें।",
    "Iske liye mere paas kaafi verified information nahi hai. Baby ki neend, play, first foods ya apne stress par ek sawaal poochhein. Health ki chinta ho toh doctor se baat karein.",
)
UNSURE = (
    "I can’t verify the whole claim from this library. Check the original source, age range and wording with a paediatrician before acting on it.",
    "इस दावे की पूरी पुष्टि नहीं हो सकी। इस पर अमल करने से पहले मूल स्रोत, उम्र और सही शब्दों की जाँच बाल रोग विशेषज्ञ के साथ करें।",
    "Main poore claim ko verify nahi kar paayi. Is par amal karne se pehle original source, age aur exact words paediatrician ke saath check karein.",
)
FAMILY = (
    "Thank you for looking out for us. Here’s what I found for our family.",
    "हमारा ख़याल रखने के लिए धन्यवाद। मुझे हमारे परिवार के लिए ये जानकारी मिली।",
    "Hamara khayal rakhne ke liye shukriya. Mujhe hamari family ke liye yeh jaankari mili.",
)
ADVICE = (
    "If you’re concerned about feeding, sleep or development, talk with your child’s clinician.",
    "खाने, नींद या विकास की चिंता हो तो बच्चे के डॉक्टर से बात करें।",
    "Feeding, neend ya development ki chinta ho toh bachche ke doctor se baat karein.",
)
CARDS = {
    "honey": Card(("avoid",),
        ("Keep honey out of food and drinks until the first birthday.",
         "पहले जन्मदिन से पहले खाने या पेय में शहद न दें।",
         "Pehle birthday se pehle khaane ya drinks mein shahad na dein."),
        ("Honey can cause infant botulism, a serious illness.", "शहद से शिशु बोटुलिज़्म नाम की गंभीर बीमारी हो सकती है।",
         "Shahad se infant botulism naam ki serious illness ho sakti hai."),
        ("Check ingredient lists and remind everyone who feeds the baby. Ask a clinician promptly about any exposure.",
         "सामग्री की सूची देखें और बच्चे को खिलाने वाले सभी लोगों को बताएँ। शहद दिया हो तो तुरंत डॉक्टर से पूछें।",
         "Ingredients dekhein aur baby ko khilaane waalon ko batayein. Shahad diya ho toh turant doctor se poochhein.")),
    "hazards": Card(("choking",),
        ("Avoid whole grapes, nuts, popcorn and hard chunks for babies and toddlers. Keep your child upright in a safe seat and supervise every bite.",
         "छोटे बच्चों को साबुत अंगूर, मेवे, पॉपकॉर्न और कड़े टुकड़े न दें। बच्चे को सुरक्षित सीट पर सीधा बैठाकर हर कौर पर नज़र रखें।",
         "Chhote bachchon ko whole grapes, nuts, popcorn aur hard pieces na dein. Safe seat par seedha bithayein aur har bite par nazar rakhein."),
        ("Hard, sticky and round pieces can block the airway.", "कड़े, चिपचिपे या गोल टुकड़े साँस का रास्ता रोक सकते हैं।",
         "Hard, sticky ya round pieces saans ka raasta rok sakte hain."),
        ("Discuss textures with a paediatrician if chewing or swallowing is difficult.",
         "चबाने या निगलने में दिक्कत हो तो बाल रोग विशेषज्ञ से पूछें।",
         "Chew ya swallow karne mein dikkat ho toh paediatrician se poochhein.")),
    "sleep": Card(("routine", "sleep"),
        ("Try the same short lullaby before a nap or bedtime. Always place your baby on their back in a separate cot with a firm, flat mattress and only a fitted sheet. Keep pillows, toys and loose blankets out.",
         "हर बार सुलाने से पहले छोटी लोरी गाएँ। बच्चे को हमेशा पीठ के बल अलग पालने में सख़्त, सपाट गद्दे पर लिटाएँ। सिर्फ़ कसी हुई चादर रखें। तकिया, खिलौने और ढीले कंबल हटाएँ।",
         "Har nap ya bedtime se pehle ek chhoti lori gaayein. Baby ko hamesha peeth ke bal alag cot mein firm, flat mattress par sulayein. Sirf fitted sheet rakhein. Pillows, toys aur loose blankets hata dein."),
        ("A familiar cue can help settling. A clear sleep space reduces hazards.", "जानी-पहचानी आवाज़ से आराम मिल सकता है। खाली पालने से खतरे कम होते हैं।",
         "Familiar awaaz se settle hone mein help mil sakti hai. Clear cot se risk kam hota hai."),
        ("Keep the lights low and follow signs of tiredness. Night waking varies, so leave room to change the timing.",
         "रोशनी हल्की रखें और थकान के संकेत देखें। रात में जागना हर बच्चे में अलग है, समय में बदलाव की जगह रखें।",
         "Light dim rakhein aur tiredness ke signs dekhein. Raat mein jaagna har baby ka alag hota hai, timing flexible rakhein.")),
    "early": Card(("feeding",),
        ("Plan to discuss starting complementary foods around six months with your baby’s clinician. Don’t start solids on a chat suggestion.",
         "करीब छह महीने की उम्र में पूरक आहार शुरू करने पर बच्चे के डॉक्टर से बात करें। चैट के आधार पर ठोस आहार शुरू न करें।",
         "Kareeb 6 months par complementary food shuru karne ke baare mein doctor se baat karein. Chat ke basis par solids shuru na karein."),
        ("Readiness and individual needs matter.", "बच्चे की तैयारी और ज़रूरतें मायने रखती हैं।", "Baby ki readiness aur needs important hain."),
        ("Bring your feeding notes to the next appointment.", "अगली मुलाक़ात पर दूध पिलाने के नोट ले जाएँ।", "Agli visit par feeding notes le jaayein.")),
    "food": Card(("solids", "choking", "feeding"),
        ("If solids have already started, offer a familiar, tolerated soft food. Seat your baby upright, stay close and stop when they turn away. Never force a bite.",
         "अगर पूरक आहार शुरू हो चुका है, तो परिचित, रास आने वाला नरम खाना दें। बच्चे को सीधा बैठाएँ, पास रहें और मुँह फेरने पर रुक जाएँ। ज़बरदस्ती न करें।",
         "Agar solids shuru ho chuke hain toh familiar, tolerated soft food dein. Baby ko seedha bithayein, paas rahein aur muh pherne par ruk jaayein. Force na karein."),
        ("Following hunger and fullness cues lets your baby set the pace.", "भूख और पेट भरने के संकेत देखकर बच्चे को अपनी गति से खाने दें।",
         "Hunger aur fullness cues se baby apni pace par kha sakta hai."),
        ("A new taste can take several tries. Offer it again another day without pressure. Ask a paediatrician about readiness or any allergies.",
         "नए स्वाद की आदत धीरे बनती है। किसी और दिन बिना दबाव दोबारा दें। तैयारी या एलर्जी के बारे में डॉक्टर से पूछें।",
         "Naya taste samajhne mein time lag sakta hai. Kisi aur din bina pressure phir try karein. Readiness ya allergy doctor se discuss karein.")),
    "screen": Card(("screens", "play6"),
        ("Skip passive screen time for babies. Try a song together or a live video call with family instead.",
         "शिशु को वीडियो दिखाने की जगह साथ में गाना गाएँ या परिवार से लाइव वीडियो कॉल करें।",
         "Baby ke liye passive screen time skip karein. Saath gaana gaayein ya family se live video call karein."),
        ("Babies learn through two-way interaction.", "बच्चे दोतरफ़ा बातचीत से सीखते हैं।", "Babies two-way interaction se seekhte hain."),
        ("Pause for a look or a sound and answer it. Stop when your baby looks away.",
         "बच्चे की नज़र या आवाज़ का इंतज़ार करें और जवाब दें। नज़र हटे तो रुक जाएँ।",
         "Baby ki nazar ya awaaz ka wait karein aur reply dein. Nazar hate toh ruk jaayein.")),
    "discipline": Card(("discipline",),
        ("Try a calm, specific request. “Please put the book on the shelf.” Notice the effort, even if you need to help. Avoid shouting or hitting.",
         "शांति से एक साफ़ बात कहें। “किताब शेल्फ़ पर रख दो।” कोशिश की सराहना करें, चाहे मदद करनी पड़े। चिल्लाएँ या मारें नहीं।",
         "Shaant hokar ek clear baat bolein. “Book shelf par rakh do, please.” Koshish ki tareef karein, chahe help karni pade. Chillayein ya maarein nahi."),
        ("A clear action gives a child something concrete to practise.", "एक साफ़ निर्देश से बच्चे को अभ्यास का मौक़ा मिलता है।",
         "Clear action se bachche ko practice ka mauka milta hai."),
        ("Once everyone is calm, ask what felt hard. Seek support if conflict keeps escalating or anyone feels unsafe.",
         "शांत होने पर पूछें कि क्या मुश्किल लगा। झगड़ा बढ़े या कोई असुरक्षित महसूस करे तो मदद लें।",
         "Shaant hone par poochhein ki kya mushkil laga. Conflict badhe ya koi unsafe feel kare toh help lein.")),
    "wellbeing": Card(("wellbeing",),
        ("You can do less today. Ask a trusted adult for one specific handover, even just ten minutes. If stress feels unmanageable, reach out to a mental health professional.",
         "आज कम करना ठीक है। किसी भरोसेमंद बड़े से एक काम सँभालने के लिए कहें, भले दस मिनट के लिए। तनाव सँभालना मुश्किल हो तो मानसिक स्वास्थ्य विशेषज्ञ से बात करें।",
         "Aaj kam karna bhi theek hai. Kisi trusted adult se ek kaam sambhaalne ko kahein, chahe dus minute ke liye. Stress zyada ho toh mental health professional se baat karein."),
        ("Small breaks can help interrupt a build-up of stress.", "छोटे विराम तनाव कम करने में मदद कर सकते हैं।",
         "Chhote breaks stress kam karne mein help kar sakte hain."),
        ("Try saying “Could you take the next turn while I rest?” Avoid comparing your day to someone else’s highlight reel.",
         "कहकर देखें, “मैं थोड़ी देर आराम करूँ तो क्या आप अगली बारी सँभालेंगे?” अपनी तुलना दूसरों से न करें।",
         "Kehkar dekhein, “Main thoda rest karun toh aap agli baari sambhaalenge?” Apna din doosron se compare na karein.")),
}


# Actions can be selected and sequenced by a provider. Only these sentences reach the UI.
PLAY = {
    "sound": ("Echo one sound your baby makes. Pause and see if they answer with a look, a smile or another sound.",
              "बच्चे की एक आवाज़ दोहराएँ। रुककर देखें कि जवाब में नज़र, मुस्कान या कोई आवाज़ आती है या नहीं।",
              "Baby ki ek sound repeat karein. Ruk kar dekhein ki reply mein nazar, smile ya koi sound milti hai."),
    "song": ("Sing the first line of a familiar song softly, then pause. Let a wiggle or smile be the next verse.",
             "कोई जानी-पहचानी पंक्ति धीरे गाएँ और रुकें। बच्चे की हलचल या मुस्कान को अगली पंक्ति मान लें।",
             "Kisi familiar song ki pehli line dheere gaayein aur rukein. Baby ki smile ya movement ko agli line maan lein."),
    "peek": ("Play peekaboo. Hide your own face behind your hands, peek out slowly and give your baby time to respond.",
             "अपना चेहरा हाथों से छुपाएँ, धीरे से झाँकें और बच्चे को जवाब देने का समय दें।",
             "Apna chehra haathon se chhupaayein, dheere se jhaankein aur baby ko reply karne ka time dein."),
    "story": ("Tell a tiny story about what you see. “A little bird looked out. Hello, sun!” Wait for your baby’s reply.",
              "जो दिख रहा है उस पर छोटी कहानी सुनाएँ। “चिड़िया ने बाहर देखा। नमस्ते सूरज!” बच्चे के जवाब का इंतज़ार करें।",
              "Jo dikh raha hai us par ek mini story sunaayein. “Chidiya ne baahar dekha. Hello, suraj!” Baby ke reply ka wait karein."),
    "floor": ("During supervised awake time on a clear floor mat, put one large, age-safe toy within sight. Let your baby reach at their own pace.",
              "जागते बच्चे के साथ साफ़ चटाई पर रहें। सामने एक बड़ा, उम्र के लिए सुरक्षित खिलौना रखें। बच्चे को अपने समय पर हाथ बढ़ाने दें।",
              "Jaagte baby ke saath clear floor mat par rahein. Saamne ek bada, age-safe toy rakhein. Baby ko apni pace par reach karne dein."),
}
PLAY_CARD = Card(("play6",),
    ("Stay close and stop if your baby turns away or gets tired.", "पास रहें और बच्चा मुँह फेरे या थके तो रुक जाएँ।",
     "Paas rahein aur baby muh phere ya thake toh ruk jaayein."),
    ("Taking turns gives your baby a chance to signal what interests them.", "बारी-बारी से खेलने पर बच्चा अपनी रुचि दिखा पाता है।",
     "Turns lene se baby apni interest dikha sakta hai."),
    ("Repeat the part your baby seemed to enjoy. This is shared time, with no score or deadline.",
     "जो हिस्सा बच्चे को पसंद आया उसे दोहराएँ। साथ समय बिताएँ, किसी अंक या समय सीमा की ज़रूरत नहीं।",
     "Jo part baby ko pasand aaya use repeat karein. Saath time bitaayein, score ya deadline ki zaroorat nahi."))
