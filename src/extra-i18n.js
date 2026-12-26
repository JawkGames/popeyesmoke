const words={
 tr:{
  continueCampaign:'Maceraya devam',newCampaign:'Yeni macera',wardrobe:'Gardırop',perks:'Kalıcı beceriler',daily:'Günlük sandık',bank:'Hazine altını',language:'Dil seçimi',ad:'Reklam izle',claim:'Al',claimed:'Alındı',equip:'Kuşan',equipped:'Seçili',max:'MAKS',free:'Ücretsiz',speed:'Hız',maxHp:'Can',magnet:'Mıknatıs',
  dailyDesc:'Her gün ücretsiz 100 hazine altını; isteğe bağlı 3 reklamla 150’şer altın.',adInfo:'Ödüller yalnız tamamlanan telefon reklamından gelir. Web denemesi: ?testads=1.',adError:'Reklam hazır değil veya tamamlanmadı.',notEnough:'Altın yetersiz.',revive:'▶ Reklam izle · Kaldığın yerden devam',spinach:'▶ Reklam izle · +50 ıspanak',double:'▶ Hazine ödülünü ikiye katla',extraGold:'▶ +180 dublon',voyage:'Sonraki kıyıya devam',endless:'Sınırsız liman macerası',chapter:'Kupa',privacy:'🔒 Gizlilik tercihleri',resumeStage:'Bölüm',milestone:'Kıyı kurtarıldı! Maceraya devam et.',soundAll:'Tüm sesler açık',soundFx:'Müzik kapalı, efektler açık',soundOff:'Tüm sesler kapalı',saved:'Kaydedildi',level:'Seviye'
 },
 en:{
  continueCampaign:'Continue voyage',newCampaign:'New voyage',wardrobe:'Wardrobe',perks:'Permanent skills',daily:'Daily chest',bank:'Treasure coins',language:'Choose language',ad:'Watch ad',claim:'Claim',claimed:'Claimed',equip:'Equip',equipped:'Equipped',max:'MAX',free:'Free',speed:'Speed',maxHp:'Health',magnet:'Magnet',
  dailyDesc:'100 free treasure coins each day; optionally watch 3 ads for 150 coins each.',adInfo:'Rewards require a completed phone ad. Browser QA: ?testads=1.',adError:'Ad unavailable or not completed.',notEnough:'Not enough coins.',revive:'▶ Watch ad · Continue here',spinach:'▶ Watch ad · +50 spinach',double:'▶ Double treasure reward',extraGold:'▶ +180 doubloons',voyage:'Continue to the next shore',endless:'Endless harbor adventure',chapter:'Circuit',privacy:'🔒 Privacy choices',resumeStage:'Stage',milestone:'Shore rescued! Continue your voyage.',soundAll:'Music and effects on',soundFx:'Music off, effects on',soundOff:'All sound off',saved:'Saved',level:'Level'
 }
};
export const ex=(lang,k)=>words[lang]?.[k]||words.en[k]||k;
