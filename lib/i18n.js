// لغات الواجهة: النصوص تبقى بالعربية في الكود، وتُترجم على الشاشة حسب هذا الجدول
export const langs = [["ar", "العربية"], ["en", "English"], ["fr", "Français"]];
export function getLang() {
  try { const l = localStorage.getItem("lang"); return l === "en" || l === "fr" ? l : "ar"; } catch { return "ar"; }
}
export function setLang(l) {
  try { localStorage.setItem("lang", l); } catch {}
  location.reload();
}

// سطر لكل نص: العربية | English | Français
const table = `
ابحث في الإعدادات|Search settings|Rechercher dans les réglages
أيقونة الإعدادات|Settings icon|Icône des réglages
شكلها ولونها|Its shape and color|Sa forme et sa couleur
الشكل|Shape|Forme
اللون|Color|Couleur
الخلفية والألوان والأشكال والترتيب|Background, colors, shapes and order|Fond, couleurs, formes et ordre
الخلفية|Background|Fond
صورة خلفية من الهاتف|Background photo from phone|Photo de fond du téléphone
تعتيم الصورة|Image dimming|Assombrir l’image
لون الخلفية|Background color|Couleur du fond
لون البطاقة|Card color|Couleur de la carte
لون الكتابة|Text color|Couleur du texte
لون السعر|Price color|Couleur du prix
لون الزر|Button color|Couleur du bouton
لون التخفيض|Discount color|Couleur de la remise
شكل الزر|Button shape|Forme du bouton
شكل التخفيض|Discount shape|Forme de la remise
شكل الصورة|Image shape|Forme de l’image
حجم الصورة|Image size|Taille de l’image
ترتيب صفحة المنتج|Product page order|Ordre de la page produit
عدد المنتجات في الصف|Products per row|Produits par ligne
الرجوع إلى تصميم المتجر|Use the store design|Revenir au design de la boutique
الرجوع إلى الشكل الأصلي|Reset to default|Réinitialiser
لوغو المتجر|Store logo|Logo de la boutique
صورة الغلاف|Cover image|Image de couverture
تطبيق أندرويد|Android app|Application Android
الإصدار المثبت:|Installed version:|Version installée :
جارٍ البحث...|Checking...|Recherche...
بحث عن إصدار جديد|Check for a new version|Chercher une nouvelle version
تعذر البحث، تأكد من الاتصال وحاول لاحقاً.|Check failed. Check your connection and try later.|Échec. Vérifiez la connexion et réessayez.
أنت على آخر إصدار ✅|You have the latest version ✅|Vous avez la dernière version ✅
يوجد إصدار جديد:|New version available:|Nouvelle version disponible :
تحديث الآن|Update now|Mettre à jour
تحميل الإصدار الجديد|Download the new version|Télécharger la nouvelle version
جارٍ التحميل|Downloading|Téléchargement
اضغط "تحديث" أو "تثبيت" في نافذة الهاتف.|Tap "Update" or "Install" in the phone dialog.|Touchez « Mettre à jour » ou « Installer ».
لم يكتمل التحديث، حاول مرة أخرى.|The update did not finish, try again.|Mise à jour inachevée, réessayez.
أغلب التحسينات تصل تلقائياً بلا تثبيت. هذا الزر لتحديثات التطبيق نفسه فقط.|Most improvements arrive automatically. This button is only for updates to the app itself.|La plupart des améliorations arrivent automatiquement. Ce bouton concerne l’application elle-même.
ابحث عن إصدار جديد وثبّته|Find and install a new version|Chercher et installer une nouvelle version
التطبيق|App|Application
اللغة|Language|Langue
العربية أو English أو Français|Arabic, English or French|Arabe, anglais ou français
المظهر|Appearance|Apparence
الوضع النهاري أو الليلي|Light or dark mode|Mode clair ou sombre
الوضع النهاري|Light mode|Mode clair
الوضع الليلي|Dark mode|Mode sombre
زر القائمة|Menu button|Bouton menu
مكانه وشكله|Position and shape|Position et forme
تسجيل الخروج|Log out|Se déconnecter
مكان وشكل زر القائمة|Menu button position and shape|Position et forme du bouton
الشكل|Shape|Forme
خط صغير|Small line|Petite ligne
لتحريك الزر: اضغط عليه مطولاً ثم اسحبه.|To move the button, long-press and drag it.|Pour déplacer le bouton, appuyez longuement puis glissez.
الوضع الليلي|Dark mode|Mode sombre
فتح متجرك|Open your store|Ouvrir votre boutique
التحديثات|Updates|Mises à jour
التصميم الجديد للوحة الهاتف|New phone dashboard design|Nouveau design mobile
رئيسية جديدة، شريط سفلي، وزر زجاجي على الحافة.|New home, bottom bar and a glass edge button.|Nouvel accueil, barre en bas et bouton en verre.
الخصائص المعلّقة تظهر لك وحدك عند تجربتها، ولا تصل للتجار حتى تطلب إطلاقها.|Pending features are visible only to you until you ask to release them.|Les fonctions en attente ne sont visibles que par vous.
مطلقة للجميع ✅|Released to everyone ✅|Publiée pour tous ✅
معلّقة ⏳|Pending ⏳|En attente ⏳
جرّبها في حسابي|Try it on my account|Essayer sur mon compte
إيقاف التجربة|Stop trying|Arrêter l’essai
صافي الربح|Net profit|Bénéfice net
آخر 7 أيام|Last 7 days|7 derniers jours
العملاء|Customers|Clients
رابط متجرك|Your store link|Lien de la boutique
شارك رابط متجرك مع عملائك|Share your store link with customers|Partagez le lien avec vos clients
نسخ الرابط|Copy link|Copier le lien
آخر طلب|Latest order|Dernière commande
لا توجد طلبيات في آخر 14 يوماً.|No orders in the last 14 days.|Aucune commande depuis 14 jours.
مراسلة العميل على واتساب|Message the customer on WhatsApp|Écrire au client sur WhatsApp
مرحباً،|Welcome,|Bonjour,
لوحة تحكم متجرك|Your store dashboard|Tableau de bord
الأكثر طلباً|Most ordered|Les plus commandées
ربح الولاية لا تُطرح منه مصاريف الإعلانات.|Wilaya profit does not deduct ad spend.|Le bénéfice par wilaya ne déduit pas la publicité.
بيانات قليلة|Not enough data|Peu de données
أسعار شراء ناقصة، الربح غير كامل|Missing purchase prices, profit is incomplete|Prix d’achat manquants, bénéfice incomplet
تحليلات الولايات|Wilaya analytics|Statistiques par wilaya
عرض الولايات النشطة فقط|Show active wilayas only|Wilayas actives uniquement
عرض كل الولايات (69 ولاية)|Show all 69 wilayas|Afficher les 69 wilayas
هذا الكود موجود، احذفه أولاً أو اختر غيره|This code exists. Delete it first or pick another.|Ce code existe. Supprimez-le ou choisissez-en un autre.
تحديث|Refresh|Actualiser
الرئيسية|Home|Accueil
الطلبات|Orders|Commandes
الطلبات المتروكة|Abandoned orders|Commandes abandonnées
المنتجات|Products|Produits
تصميم المتجر|Store design|Design de la boutique
إدارة المخزون|Stock|Stock
شركات التوصيل|Couriers|Transporteurs
التقارير والإحصائيات|Reports & stats|Rapports et statistiques
صفحات الهبوط|Landing pages|Pages de vente
الإعدادات|Settings|Réglages
القسائم والتخفيضات|Coupons & discounts|Coupons et remises
سلة المحذوفات|Trash|Corbeille
الاشتراك والدفع|Subscription|Abonnement
تعذر قراءة المتجر:|Could not load the store:|Impossible de charger la boutique :
تم النسخ ✅|Copied ✅|Copié ✅
‹ زيارة المتجر|Visit store ›|Voir la boutique ›
مشاركة رابط المتجر|Share store link|Partager le lien
حمّل تطبيق المنصة|Get the app|Installer l’application
القائمة|Menu|Menu
البحث عن طلبية (هاتف أو اسم)|Search orders (phone or name)|Chercher (téléphone ou nom)
بحث|Search|Chercher
طلبية جديدة|new orders|nouvelles commandes
الحساب|Account|Compte
المدير العام|Super admin|Administrateur
خروج|Sign out|Déconnexion
متجرك موقوف حالياً، تواصل مع إدارة المنصة.|Your store is suspended. Contact support.|Votre boutique est suspendue. Contactez le support.
كل الطلبات|All orders|Toutes les commandes
طلبات جديدة|New orders|Nouvelles
رابط متجرك|Your store link|Lien de votre boutique
فتح المتجر|Open store|Ouvrir la boutique
نسخ الرابط|Copy link|Copier le lien
جديد|New|Nouvelle
مؤكد|Confirmed|Confirmée
قيد التوصيل|Shipping|En livraison
مسلّمة|Delivered|Livrée
مرتجعة (روتور)|Returned|Retournée
ملغى|Cancelled|Annulée
للمنزل|Home delivery|À domicile
للمكتب|Desk pickup|Au bureau
رقمي|Digital|Numérique
تعذر التحميل:|Loading failed:|Échec du chargement :
تعذر التعديل:|Update failed:|Échec de la modification :
جارٍ الإرسال إلى|Sending to|Envoi à
لم تُرسل تلقائياً:|Not sent automatically:|Non envoyée automatiquement :
نقل الطلبية إلى سلة المحذوفات؟|Move this order to trash?|Mettre la commande à la corbeille ?
تعذر الحذف:|Delete failed:|Échec de la suppression :
تحديث القائمة|Refresh|Actualiser
نتائج البحث عن:|Results for:|Résultats pour :
لا توجد نتيجة.|No results.|Aucun résultat.
لا توجد طلبات بعد.|No orders yet.|Aucune commande.
دج|DZD|DA
حذف|Delete|Supprimer
المزيد|More|Plus
سعر التخفيض يجب أن يكون أقل من السعر|Sale price must be lower than the price|Le prix promo doit être inférieur
تعذر الحفظ:|Save failed:|Échec de l’enregistrement :
تعذر رفع الصورة:|Image upload failed:|Échec de l’envoi de l’image :
نقل المنتج إلى سلة المحذوفات؟|Move this product to trash?|Mettre le produit à la corbeille ?
تعديل المنتج|Edit product|Modifier le produit
إضافة منتج|Add product|Ajouter un produit
اسم المنتج|Product name|Nom du produit
السعر دج|Price (DZD)|Prix (DA)
بعد التخفيض|Sale price|Prix promo
الوصف|Description|Description
جارٍ رفع الصورة...|Uploading image...|Envoi de l’image...
تغيير الصورة|Change image|Changer l’image
رفع صورة من الهاتف|Upload a photo|Ajouter une photo
حذف الصورة|Remove image|Supprimer l’image
رابط فيديو (YouTube, TikTok, Facebook, Instagram)|Video link (YouTube, TikTok, Facebook, Instagram)|Lien vidéo (YouTube, TikTok, Facebook, Instagram)
منتج ملموس|Physical product|Produit physique
منتج رقمي|Digital product|Produit numérique
بدون عرض إضافي (Order Bump)|No order bump|Sans order bump
المنتج المقترح الحالي|Current suggested product|Produit proposé actuel
اقترح معه:|Suggest with it:|Proposer avec :
سعره داخل العرض دج|Price in the offer (DZD)|Prix dans l’offre (DA)
حفظ التعديل|Save changes|Enregistrer
إضافة|Add|Ajouter
إلغاء|Cancel|Annuler
ابحث بأول حروف اسم المنتج|Search by first letters of the name|Chercher par le début du nom
لا توجد منتجات بعد.|No products yet.|Aucun produit.
تعديل|Edit|Modifier
عرض المزيد|Show more|Voir plus
زبائن كتبوا أرقامهم ولم يؤكدوا الطلب.|Customers who typed their number but did not confirm.|Clients qui ont saisi leur numéro sans confirmer.
لا توجد سلات متروكة.|No abandoned carts.|Aucun panier abandonné.
بدون اسم|No name|Sans nom
قسيمة جديدة|New coupon|Nouveau coupon
نسبة التخفيض %|Discount %|Remise %
تم الحفظ ✅|Saved ✅|Enregistré ✅
حفظ|Save|Enregistrer
جارٍ التحميل...|Loading...|Chargement...
أرسلنا رابط تغيير كلمة المرور إلى بريدك|We emailed you a password reset link|Lien de réinitialisation envoyé par e-mail
تعذر الإرسال، حاول لاحقاً|Could not send, try later|Envoi impossible, réessayez
تغيير كلمة المرور|Change password|Changer le mot de passe
الحساب الشخصي|My account|Mon compte
معلومات الحساب وكلمة المرور|Account details and password|Informations et mot de passe
المظهر والقائمة الجانبية|Appearance|Apparence
جهة زر القائمة وطريقة تحريكه|Menu button side and how to move it|Côté du bouton menu et déplacement
إدارة الاشتراك|Manage subscription|Gérer l’abonnement
مراجعة وتجديد اشتراكك في homez ezy life|Review and renew your homez ezy life plan|Consulter et renouveler votre abonnement
المتجر|Store|Boutique
معلومات المتجر|Store details|Informations boutique
الاسم والهاتف والولاية|Name, phone and wilaya|Nom, téléphone et wilaya
رابط المتجر الإلكتروني|Online store link|Lien de la boutique
رابط متجرك لمشاركته مع الزبائن|Share it with your customers|À partager avec vos clients
اللوغو والألوان وصورة الغلاف|Logo, colors and cover|Logo, couleurs et couverture
التوصيل|Delivery|Livraison
أسعار الشحن والتوصيل|Delivery rates|Tarifs de livraison
أسعار المنزل والمكتب لكل ولاية|Home and desk prices per wilaya|Prix domicile et bureau par wilaya
الربط مع شركات التوصيل|Connect couriers|Relier les transporteurs
أشهر 10 شركات والإرسال التلقائي|Top 10 couriers and auto-send|10 transporteurs et envoi automatique
التسويق|Marketing|Marketing
بيكسل الإعلانات|Ad pixels|Pixels publicitaires
بيكسل فيسبوك وتيك توك وسناب شات|Facebook, TikTok and Snapchat pixels|Pixels Facebook, TikTok et Snapchat
أكواد التخفيض للزبائن|Discount codes for customers|Codes promo clients
صفحة خاصة لكل منتج|A page for each product|Une page par produit
الكل|All|Tout
→ كل الإعدادات|← All settings|← Tous les réglages
قم بإدارة إعدادات متجرك وتخصيص تجربة زبائنك|Manage your store and customer experience|Gérez votre boutique et l’expérience client
تم الربط ✅|Connected ✅|Connecté ✅
إلغاء ربط|Disconnect|Déconnecter
تم إلغاء الربط|Disconnected|Déconnecté
جارٍ الاختبار...|Testing...|Test en cours...
المفاتيح تعمل ✅|Keys work ✅|Clés valides ✅
انقطع الاتصال|Connection lost|Connexion perdue
الإرسال التلقائي عند تأكيد الطلبية|Send automatically when an order is confirmed|Envoi automatique à la confirmation
الشركة الافتراضية|Default courier|Transporteur par défaut
اربط شركة أولاً|Connect a courier first|Reliez d’abord un transporteur
شركات في العائلة|companies in this family|sociétés dans la famille
تجريبي|Beta|Bêta
ربط مباشر|Direct connection|Connexion directe
ربط|Connect|Relier
عائلة|Family|Famille
رجوع|Back|Retour
إغلاق|Close|Fermer
شركة Ecotrack أخرى|Other Ecotrack company|Autre société Ecotrack
ربط تجريبي: جرّب بطلبية واحدة وتأكد من ظهورها في حساب الشركة.|Beta: try one order and check it appears in your courier account.|Bêta : testez avec une commande et vérifiez chez le transporteur.
اختبار المفاتيح|Test keys|Tester les clés
إلغاء الربط|Disconnect|Déconnecter
اضغط حفظ لتثبيت الأسعار|Press save to keep the prices|Enregistrez pour valider les prix
سعر واحد لكل الولايات|One price for all wilayas|Un prix pour toutes les wilayas
تطبيق|Apply|Appliquer
الخانة الفارغة تعني أن التوصيل غير متاح.|An empty field means no delivery.|Case vide : livraison indisponible.
الولاية|Wilaya|Wilaya
المنزل|Home|Domicile
المكتب|Desk|Bureau
حفظ الأسعار|Save prices|Enregistrer les prix
لون المتجر|Store color|Couleur de la boutique
https:// رابط لوغو المتجر|https:// store logo link|https:// lien du logo
شريط إعلان (مثال: توصيل سريع)|Announcement bar (e.g. fast delivery)|Bandeau (ex. livraison rapide)
https:// رابط صورة الغلاف|https:// cover image link|https:// lien de la couverture
معاينة المتجر|Preview store|Aperçu de la boutique
فتح القائمة|Open menu|Ouvrir le menu
لتحريك المقبض: اضغط عليه مطولاً ثم اسحبه.|Long press the handle or the bar, then drag to move it.|Appui long sur la poignée ou la barre, puis glissez.
الشكل|Shape|Forme
نصف دائرة|Half circle|Demi-cercle
خط عمودي|Vertical line|Ligne verticale
الجهة|Side|Côté
يمين|Right|Droite
يسار|Left|Gauche
الحجم|Size|Taille
صغير|Small|Petite
متوسط|Medium|Moyenne
كبير|Large|Grande
اللون|Handle color|Couleur de la poignée
لون الشريط العائم|Floating bar color|Couleur de la barre flottante
إرجاع الشريط إلى مكانه|Reset bar position|Replacer la barre
اللغة|Language|Langue
الشريط العائم|Floating bar|Barre flottante
التقارير|Reports|Rapports
صفحة خاصة بمنتج واحد تضع رابطها في إعلاناتك.|A single-product page to link from your ads.|Page d’un seul produit à mettre dans vos pubs.
اختر المنتج|Choose a product|Choisir le produit
نقل صفحة الهبوط إلى سلة المحذوفات؟|Move this landing page to trash?|Mettre la page à la corbeille ?
عنوان جذاب|Catchy headline|Titre accrocheur
ميزة في كل سطر|One feature per line|Un avantage par ligne
معاينة|Preview|Aperçu
تم ✅|Done ✅|Fait ✅
حذف الصفحة|Delete page|Supprimer la page
اليوم|Today|Aujourd’hui
7 أيام|7 days|7 jours
الشهر|Month|Mois
منحنى المبيعات، أعلى قيمة|Sales curve, peak value|Courbe des ventes, maximum
أعلى:|Max:|Max :
دائرة نسبية لحالات الطلبيات|Order status donut chart|Répartition des statuts
لا توجد طلبيات في هذه الفترة|No orders in this period|Aucune commande sur la période
وقت الذروة|Peak hours|Heures de pointe
باقي الأوقات|Other hours|Autres heures
لا توجد بيانات بعد.|No data yet.|Pas encore de données.
الطلبيات كثيرة: الحساب من آخر 5000 طلبية فقط.|Many orders: only the last 5000 are counted.|Beaucoup de commandes : 5000 dernières seulement.
الخسارة الصافية|Net loss|Perte nette
الربح الصافي|Net profit|Bénéfice net
من الطلبيات المسلّمة، بعد سعر الشراء وخسائر الروتور والإعلانات.|From delivered orders, after cost, return losses and ads.|Commandes livrées, après achat, retours et pubs.
طلبية مسلّمة بلا سعر شراء ولم تدخل في الربح. أضف الأسعار من إدارة المخزون ←|delivered orders have no cost price and are not counted. Add prices in Stock →|commandes livrées sans prix d’achat, non comptées. Ajoutez les prix dans Stock →
المبيعات المسلّمة|Delivered sales|Ventes livrées
في انتظار التسليم|Awaiting delivery|En attente de livraison
سعر شراء المبيعات|Cost of goods|Coût d’achat
خسائر الروتور|Return losses|Pertes sur retours
مصاريف الإعلانات|Ad spend|Dépenses pub
عدد الطلبيات|Order count|Nombre de commandes
منحنى المبيعات (مؤكدة ومسلّمة)|Sales (confirmed and delivered)|Ventes (confirmées et livrées)
حالة الطلبيات|Order status|Statut des commandes
أوقات كثرة الطلبيات|Busiest hours|Heures les plus actives
الأكثر مبيعاً|Best sellers|Meilleures ventes
قطعة|pcs|pièces
الأكثر ربحاً|Most profitable|Les plus rentables
الأكثر إرجاعاً (روتور)|Most returned|Les plus retournés
جديدة|New|Nouvelles
مؤكدة|Confirmed|Confirmées
في الطريق|On the way|En route
ملغاة|Cancelled|Annulées
خسارة كل روتور (دج)|Loss per return (DZD)|Perte par retour (DA)
الإعلانات في الشهر (دج)|Ads per month (DZD)|Pub par mois (DA)
أضف منتجاً أولاً.|Add a product first.|Ajoutez d’abord un produit.
الباقي:|Remaining:|Restant :
سعر الشراء (دج)|Cost price (DZD)|Prix d’achat (DA)
الكمية المستلمة|Quantity received|Quantité reçue
منتج|Product|Produit
طلبية|Order|Commande
قسيمة|Coupon|Coupon
صفحة هبوط|Landing page|Page de vente
سلة متروكة|Abandoned cart|Panier abandonné
تعذر الاسترجاع:|Restore failed:|Échec de la restauration :
العناصر المحذوفة تبقى يومين، ثم تُمسح نهائياً.|Deleted items stay 2 days, then are removed for good.|Conservés 2 jours puis supprimés.
السلة فارغة.|The trash is empty.|La corbeille est vide.
· بقي|· left:|· reste
استرجاع|Restore|Restaurer
قيد المراجعة|Under review|En vérification
مقبول|Accepted|Accepté
مرفوض|Rejected|Refusé
تم الإرسال، سنراجع الدفع ✅|Sent, we will check the payment ✅|Envoyé, paiement à vérifier ✅
تعذر الإرسال:|Sending failed:|Échec de l’envoi :
شهري|Monthly|Mensuel
3 أشهر|3 months|3 mois
سنوي|Yearly|Annuel
اشتراكك|Your subscription|Votre abonnement
الخطة المجانية|Free plan|Offre gratuite
اختيار الباقة|Choose plan|Choisir l’offre
الدفع|Payment|Paiement
التأكيد|Confirmation|Confirmation
خطط الدفع لم تُحدد بعد.|Plans are not set yet.|Offres pas encore définies.
الباقة|Plan|Offre
توفير|Save|Économie
ادفع|Pay|Payez
دج عبر BaridiMob أو CCP|DZD by BaridiMob or CCP|DA par BaridiMob ou CCP
صاحب الحساب:|Account holder:|Titulaire :
دفعت، التالي|I paid, next|J’ai payé, suivant
تأكيد الدفع:|Payment confirmation:|Confirmation du paiement :
رقم عملية الدفع|Transaction number|Numéro de transaction
إرسال إثبات الدفع|Send proof of payment|Envoyer la preuve
أُرسل إلى|Sent to|Envoyée à
تأكدت من حساب الشركة أن الطلبية غير موجودة؟|Did you check the courier account: the order is not there?|Vérifié chez le transporteur : commande absente ?
غير موجودة، أعد المحاولة|Not there, retry|Absente, réessayer
شركة التوصيل|Courier|Transporteur
إرسال|Send|Envoyer
هذا الرابط محجوز، اختر غيره|This link is taken, pick another|Lien déjà pris, choisissez-en un autre
أنشئ متجرك|Create your store|Créez votre boutique
اسم المتجر|Store name|Nom de la boutique
رابط المتجر: حروف لاتينية وأرقام وشرطة، ولا يمكن تغييره لاحقاً.|Store link: Latin letters, numbers and dashes. It cannot be changed.|Lien : lettres latines, chiffres et tirets. Non modifiable.
رقم الهاتف|Phone number|Téléphone
اختر الولاية|Choose wilaya|Choisir la wilaya
جارٍ التحميل|Loading|Chargement
يوجد تحديث جديد لـ homez ezy life|A new update is available|Une mise à jour est disponible
تحديث الآن|Update now|Mettre à jour
ثبّت التطبيق|Install app|Installer
لاحقاً|Later|Plus tard
كلمة السر|Password|Mot de passe
إخفاء كلمة السر|Hide password|Masquer
إظهار كلمة السر|Show password|Afficher
اكتب بريدك أولاً|Type your email first|Saisissez d’abord votre e-mail
إذا كان البريد مسجلاً، ستصلك رسالة (تفقد Spam)|If the email is registered you will get a message (check Spam)|Si l’e-mail existe, vous recevrez un message (voir Spam)
ليس لديك حساب؟|No account?|Pas de compte ?
إنشاء حساب جديد|Create new account|Créer un compte
البريد الإلكتروني|Email|E-mail
انتظر...|Please wait...|Patientez...
تسجيل الدخول|Sign in|Se connecter
هل نسيت كلمة السر؟|Forgot password?|Mot de passe oublié ?
أرسل رابط الاستعادة إلى بريدي|Email me a reset link|M’envoyer un lien
تواصل معنا عبر تيليغرام|Contact us on Telegram|Contactez-nous sur Telegram
لديك حساب؟|Have an account?|Déjà un compte ?
إنشاء حساب|Sign up|S’inscrire
هذا البريد مسجل من قبل، ادخل من صفحة الدخول|Email already registered, please sign in|E-mail déjà inscrit, connectez-vous
البريد غير صحيح|Invalid email|E-mail invalide
كلمة السر قصيرة (6 أحرف على الأقل)|Password too short (6+ characters)|Mot de passe trop court (6 min.)
كلمة السر ضعيفة، استعمل حروفاً وأرقاماً|Weak password, use letters and numbers|Mot de passe faible
البريد أو كلمة السر خطأ|Wrong email or password|E-mail ou mot de passe incorrect
هذا الحساب موقوف|This account is disabled|Compte désactivé
محاولات كثيرة، انتظر قليلاً ثم أعد|Too many attempts, wait a moment|Trop de tentatives, patientez
تعذر الاتصال، تأكد من الإنترنت|Connection failed, check your internet|Connexion impossible
وقع خطأ|Something went wrong|Une erreur est survenue
التطبيق مثبت عندك ✅|The app is already installed ✅|Application déjà installée ✅
من قائمة المتصفح اختر: إضافة إلى الشاشة الرئيسية|In the browser menu choose “Add to home screen”|Menu du navigateur : « Ajouter à l’écran d’accueil »
هذه الطلبية أُرسلت أو قيد الإرسال، حدّث القائمة|Already sent or sending, refresh the list|Déjà envoyée, actualisez
انقطع الاتصال. تفقد حسابك عند الشركة قبل إعادة الإرسال.|Connection lost. Check the courier account before resending.|Connexion perdue. Vérifiez avant de renvoyer.
انتهت مهلة يومين|The 2-day window has passed|Délai de 2 jours dépassé
جارٍ حفظ الصور...|Saving images...|Enregistrement des images...
تم حفظ الصور ✅|Images saved ✅|Images enregistrées ✅
خانات استمارة الطلب|Order form fields|Champs du formulaire
إظهار اللون|Show color|Afficher la couleur
إظهار المقاس|Show size|Afficher la taille
إظهار القسيمة|Show coupon|Afficher le coupon
✕ إغلاق المعاينة|✕ Close preview|✕ Fermer l’aperçu
اسحب من ☰ لترتيب الصور. تُحفظ وحدها.|Drag ☰ to reorder. Saved automatically.|Glissez ☰ pour trier. Enregistré automatiquement.
شكل الصفحة يتبع "تصميم المتجر".|The page look follows “Store design”.|L’apparence suit « Design de la boutique ».
صور الإشهار|Promo images|Images promotionnelles
＋ أضف صوراً|＋ Add images|＋ Ajouter des images
جارٍ الرفع:|Uploading:|Envoi :
تعذر رفع:|Failed to upload:|Échec d’envoi :
للأعلى|Move up|Monter
للأسفل|Move down|Descendre
اضغط "حفظ" حتى تظهر للزبون.|Press “Save” so customers can see them.|Appuyez sur « Enregistrer » pour les publier.
تعذر الحفظ، تأكد من الإنترنت وأعد المحاولة|Could not save, check your internet and retry|Échec, vérifiez Internet et réessayez
عندك تغييرات لم تُحفظ|You have unsaved changes|Modifications non enregistrées
جارٍ الحفظ...|Saving...|Enregistrement...
حفظ التغييرات|Save changes|Enregistrer les modifications
كل الإعدادات محفوظة ✅|All settings are saved ✅|Tout est enregistré ✅
حالة الربط (آخر محاولة فعلية)|Connection status (last real attempt)|État de la connexion (dernier essai réel)
تيليغرام|Telegram|Telegram
✅ نجح|✅ Succeeded|✅ Réussi
❌ فشل|❌ Failed|❌ Échec
لا توجد محاولة بعد|No attempt yet|Aucun essai pour le moment
↻ تحديث الحالة|↻ Refresh status|↻ Actualiser l’état
متوقف|Off|Désactivé
مفعّل|On|Activé
أكمل الإعداد ليعمل|Finish the setup to start|Terminez la configuration
بدون|None|Aucun
تم جلب المعرف وحفظه ✅|Chat ID fetched and saved ✅|Identifiant récupéré et enregistré ✅
وصلت الرسالة ✅ تفقد تيليغرام|Message sent ✅ check Telegram|Message envoyé ✅ vérifiez Telegram
الجدول يرد ✅|The sheet responds ✅|La feuille répond ✅
الرابط والمفتاح السري والاختبار|Link, secret key and test|Lien, clé secrète et test
افتح جدولاً جديداً، ثم Extensions ثم Apps Script (فعّل "موقع سطح المكتب" في Chrome).|Open a new sheet, then Extensions, then Apps Script (turn on “Desktop site” in Chrome).|Ouvrez une feuille, puis Extensions, puis Apps Script (activez « Site pour ordinateur » dans Chrome).
امسح الموجود والصق الكود التالي واحفظ.|Delete what is there, paste the code below and save.|Effacez le contenu, collez le code ci-dessous et enregistrez.
Deploy ثم New deployment ثم Web app. اختر Execute as: Me و Who has access: Anyone.|Deploy, New deployment, Web app. Choose Execute as: Me and Who has access: Anyone.|Deploy, New deployment, Web app. Choisissez Execute as: Me et Who has access: Anyone.
انسخ الرابط الذي ينتهي بـ exec والصقه هنا.|Copy the link ending in exec and paste it here.|Copiez le lien finissant par exec et collez-le ici.
نسخ السكربت الجاهز|Copy the ready script|Copier le script
اختبار الاتصال|Test connection|Tester la connexion
ملخص يومي في الجدول|Daily summary in the sheet|Résumé quotidien dans la feuille
إشعارات تيليغرام|Telegram notifications|Notifications Telegram
رمز البوت ومعرف المحادثة والاختبار|Bot token, chat ID and test|Jeton du bot, identifiant et test
في تيليغرام افتح @BotFather وأرسل /newbot وانسخ الرمز.|In Telegram open @BotFather, send /newbot and copy the token.|Dans Telegram, ouvrez @BotFather, envoyez /newbot et copiez le jeton.
افتح بوتك الجديد واضغط Start وأرسل أي رسالة.|Open your new bot, press Start and send any message.|Ouvrez votre nouveau bot, appuyez sur Start et envoyez un message.
الصق الرمز هنا واضغط "جلب المعرف تلقائياً"، ثم أرسل رسالة تجريبية.|Paste the token here, tap “Fetch chat ID”, then send a test message.|Collez le jeton, touchez « Récupérer l’identifiant », puis envoyez un test.
رمز البوت|Bot token|Jeton du bot
إظهار الرمز|Show token|Afficher le jeton
معرف المحادثة|Chat ID|Identifiant de discussion
جلب المعرف تلقائياً|Fetch chat ID|Récupérer l’identifiant
إرسال رسالة تجريبية|Send a test message|Envoyer un message test
رسالة عند كل طلبية جديدة|Message for every new order|Message à chaque nouvelle commande
تنبيه الطلبيات المشبوهة|Suspicious order alerts|Alertes de commandes suspectes
التقرير اليومي|Daily report|Rapport quotidien
✓ حفظ الإعدادات|✓ Save settings|✓ Enregistrer
سجل الدخول من جديد|Sign in again|Reconnectez-vous
أكد بريدك الإلكتروني أولاً|Confirm your email first|Confirmez d’abord votre e-mail
محاولات كثيرة، انتظر دقيقة|Too many attempts, wait a minute|Trop de tentatives, patientez une minute
الصق رابط Web App الذي ينتهي بـ exec|Paste the Web App link ending in exec|Collez le lien Web App finissant par exec
اختبار|Test|Test
لم يرد الجدول. تأكد من النشر للجميع (Anyone) ومن لصق السكربت كما هو|The sheet did not respond. Check it is deployed to Anyone and the script is unchanged|La feuille n’a pas répondu. Vérifiez l’accès Anyone et le script
رمز البوت غير صحيح، انسخه كاملاً من BotFather|Wrong bot token, copy it fully from BotFather|Jeton incorrect, copiez-le en entier depuis BotFather
هذا البوت مستعمل في خدمة أخرى، أنشئ بوتاً جديداً|This bot is used by another service, create a new one|Ce bot est utilisé ailleurs, créez-en un nouveau
رمز البوت غير صحيح|Wrong bot token|Jeton incorrect
افتح بوتك واضغط Start وأرسل أي رسالة، ثم أعد المحاولة|Open your bot, press Start, send a message, then retry|Ouvrez votre bot, appuyez sur Start, envoyez un message puis réessayez
اجلب معرف المحادثة أولاً|Fetch the chat ID first|Récupérez d’abord l’identifiant
لم تُرسل الرسالة. تأكد أنك ضغطت Start في بوتك|Message not sent. Make sure you pressed Start in your bot|Message non envoyé. Appuyez sur Start dans votre bot
طلب غير صالح|Invalid request|Requête invalide
تعذر الاتصال، حاول من جديد|Connection failed, try again|Connexion impossible, réessayez
تنبيه|Alert|Alerte
`;

const rows = table.trim().split("\n").map((l) => l.split("|"));
const maps = {
  en: new Map(rows.map((r) => [r[0], r[1]])),
  fr: new Map(rows.map((r) => [r[0], r[2]])),
};
// نصوص تتبعها قيمة متغيرة (خطأ، اسم...)
const prefixes = rows.map((r) => r[0]).filter((k) => k.endsWith(":")).sort((a, b) => b.length - a.length);

export function translate(text, lang) {
  const map = maps[lang];
  if (!map || !/[\u0600-\u06ff]/.test(text)) return text;
  const key = text.trim();
  if (!key) return text;
  const exact = map.get(key);
  if (exact !== undefined) return text.replace(key, () => exact);
  const p = prefixes.find((k) => key.startsWith(k));
  if (p) return text.replace(p, () => map.get(p));
  // المبالغ: "1200 دج"
  return text.replace(/(\d) دج/g, "$1 " + map.get("دج"));
}
