/**
 * A real check, run once and kept here so a visitor sees a finished result
 * before they are asked for anything. Regenerate with tests/make-example.mjs
 * when the wording or the checks change; the date on the card comes from
 * `checkedAt` so nobody mistakes it for a live result.
 */
export const EXAMPLE = {
  "checkedAt": "2026-12-16",
  "text": "Summer Internship Opportunity — Cairo\nWe are hiring interns now for a big company. No experience needed.\nSalary up to 15000 EGP per month.\nTo apply send your CV to hr.internships.egypt@gmail.com\nRegistration fee 100 EGP. Limited seats, apply now on WhatsApp 01012345678",
  "profileLabel": {
    "en": "sample profile: 3rd year, Data Science, Python/SQL/Excel, 3 months experience",
    "ar": "بيانات تجريبية: سنة تالتة، علوم بيانات، بايثون وSQL وإكسل، ٣ شهور خبرة"
  },
  "result": {
    "posting": {
      "title": "Summer Internship Opportunity — Cairo",
      "company": "",
      "url": "",
      "host": "",
      "deadline": null,
      "posted": null,
      "ageDays": null,
      "location": "",
      "skills": [],
      "years": null,
      "seniority": "entry",
      "noExp": true,
      "contactEmails": [
        "hr.internships.egypt@gmail.com"
      ],
      "contactPhones": [
        "01012345678"
      ],
      "textLength": 269
    },
    "signals": [
      {
        "id": "contact_email",
        "status": "bad",
        "label": {
          "en": "Contact email",
          "ar": "إيميل التواصل"
        },
        "detail": {
          "en": "The contact is hr.internships.egypt@gmail.com, a free mailbox. Real employers hiring for a role usually write from a company address.",
          "ar": "التواصل على hr.internships.egypt@gmail.com، إيميل مجاني. الشركات اللي بتوظف عادة بتبعت من إيميل الشركة."
        },
        "evidence": {
          "email": "hr.internships.egypt@gmail.com"
        },
        "ran": true,
        "material": true,
        "byHand": null
      },
      {
        "id": "company_site",
        "status": "info",
        "label": {
          "en": "Company website",
          "ar": "موقع الشركة"
        },
        "detail": {
          "en": "The posting does not name the employer (\"Confidential Company\" or nothing), so the company cannot be checked at all. Very common on Egyptian boards, but it is also how a harvesting ad hides.",
          "ar": "الإعلان مش بيذكر اسم الشركة (\"شركة سرية\" أو مفيش)، فمش ممكن نفحص الشركة. ده شائع جدًا على المواقع المصرية، بس كمان ده اللي بيخلي إعلان جمع البيانات مخفي."
        },
        "evidence": null,
        "ran": false,
        "material": true,
        "byHand": {
          "en": "The ad does not name the employer, so ask which company it is before you send anything, then search that name and open its website or LinkedIn page.",
          "ar": "الإعلان مش بيذكر الشركة، فاسأل عن اسم الشركة قبل ما تبعت أي حاجة، وبعدين دوّر على الاسم وافتح موقعها أو صفحتها على لينكدإن."
        }
      },
      {
        "id": "age",
        "status": "unknown",
        "label": {
          "en": "Posting age",
          "ar": "عمر الإعلان"
        },
        "detail": {
          "en": "No posting date found and no archive copy, so the age is unknown.",
          "ar": "مفيش تاريخ نشر ولا نسخة محفوظة، فالعمر غير معروف."
        },
        "evidence": null,
        "ran": false,
        "material": true,
        "byHand": null
      },
      {
        "id": "fee",
        "status": "bad",
        "label": {
          "en": "Money asked from you",
          "ar": "فلوس مطلوبة منك"
        },
        "detail": {
          "en": "The text asks for a fee or a deposit. A real internship never charges the candidate; this is the most common paid-scam pattern in Egypt.",
          "ar": "النص بيطلب رسوم أو تأمين. التدريب الحقيقي مش بياخد فلوس من المتقدم، وده أشهر شكل للنصب في مصر."
        },
        "evidence": null,
        "ran": true,
        "material": true,
        "byHand": null
      },
      {
        "id": "contact_channel",
        "status": "warn",
        "label": {
          "en": "How to apply",
          "ar": "طريقة التقديم"
        },
        "detail": {
          "en": "A chat app is one of the contact routes. Normal for small Egyptian employers, but keep the conversation there only if the employer checks out.",
          "ar": "الشات واحد من طرق التواصل. ده طبيعي عند شركات صغيرة في مصر، بس كمّل فيه لو صاحب العمل اتأكد إنه حقيقي."
        },
        "evidence": {
          "whatsapp": true,
          "telegram": false
        },
        "ran": true,
        "material": true,
        "byHand": null
      },
      {
        "id": "pressure",
        "status": "warn",
        "label": {
          "en": "Pressure tactics",
          "ar": "أسلوب ضغط"
        },
        "detail": {
          "en": "Urgent wording (\"apply now\", \"limited seats\") combined with the signals above is how rushed decisions get made.",
          "ar": "كلام مستعجل (\"قدم حالًا\"، \"أماكن محدودة\") مع العلامات اللي فوق هو اللي بيخلي الناس تقرر بسرعة."
        },
        "evidence": null,
        "ran": true,
        "material": true,
        "byHand": null
      },
      {
        "id": "pay",
        "status": "warn",
        "label": {
          "en": "Pay claims",
          "ar": "كلام عن المرتب"
        },
        "detail": {
          "en": "A specific big number appears in the text. Check it against the market before you believe it; inflated pay is a hook.",
          "ar": "فيه رقم كبير مذكور. قارنه بالسوق قبل ما تصدقه؛ الأرقام المبالغ فيها بتبقى طُعم."
        },
        "evidence": null,
        "ran": true,
        "material": true,
        "byHand": null
      },
      {
        "id": "duplicates",
        "status": "unknown",
        "label": {
          "en": "Same text posted elsewhere",
          "ar": "نفس النص في أماكن تانية"
        },
        "detail": {
          "en": "Not checked in this saved example. On your own posting the check runs when you press \"Search the wording\".",
          "ar": "مااتفحصش في المثال المحفوظ ده. على إعلانك انت، الفحص بيشتغل لما تضغط \"ابحث عن الصياغة\"."
        },
        "evidence": {
          "pending": false
        },
        "ran": false,
        "material": false,
        "byHand": null
      }
    ],
    "risk": 9.8,
    "verdict": "high",
    "checked": {
      "done": 5,
      "total": 8,
      "unknown": 3,
      "words": 41
    },
    "gaps": [
      {
        "id": "company_site",
        "label": {
          "en": "Company website",
          "ar": "موقع الشركة"
        },
        "byHand": {
          "en": "The ad does not name the employer, so ask which company it is before you send anything, then search that name and open its website or LinkedIn page.",
          "ar": "الإعلان مش بيذكر الشركة، فاسأل عن اسم الشركة قبل ما تبعت أي حاجة، وبعدين دوّر على الاسم وافتح موقعها أو صفحتها على لينكدإن."
        }
      },
      {
        "id": "age",
        "label": {
          "en": "Posting age",
          "ar": "عمر الإعلان"
        },
        "byHand": {
          "en": "Look for a posting date on the ad. With no date and no archive copy, its age is unknown.",
          "ar": "دوّر على تاريخ نشر في الإعلان. من غير تاريخ ولا نسخة محفوظة، العمر مجهول."
        }
      }
    ],
    "odds": {
      "level": "plausible",
      "reasons": [
        {
          "en": "Entry level or no experience needed, which matches where you are.",
          "ar": "المستوى مبتدئ أو مش بيطلبوا خبرة، وده مناسب لمستواك."
        },
        {
          "en": "The posting does not list the skills it needs, so skill fit cannot be judged.",
          "ar": "الإعلان مش ذاكر المهارات المطلوبة، فمش ممكن نحكم على مدى تطابق مهاراتك."
        }
      ],
      "missingSkills": [],
      "matchedSkills": []
    },
    "searchText": "Summer Internship Opportunity — Cairo\nWe are hiring interns now for a big company. No experience needed.\nSalary up to 15000 EGP per month.\nTo apply send your CV to hr.internships.egypt@gmail.com\nRegistration fee 100 EGP. Limited seats, apply now on WhatsApp 01012345678",
    "canSearch": false,
    "read": {
      "page": false,
      "source": null,
      "error": null
    }
  }
};
