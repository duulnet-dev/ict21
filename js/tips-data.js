/* 비법 카드(인포그래픽에 얹는 긴 글). 모두 정창실에서 새로 쓴 글이라 저작권에 걸리지 않아요.
   건강 글은 출처(src)에 적은 기관 자료를 확인하고 우리말로 새로 썼어요.
   한 줄 = 소제목|설명|영문 소제목|영문 설명 */
(function () {
  const C = (id, topic, ko, en, subKo, subEn, items, keys, endKo, endEn, src) => ({ id, topic, ko, en, subKo, subEn, items: items.split('\n').map((l) => l.split('|')), keys: keys.split(',').map((k) => k.split('|')), endKo, endEn, src: src || '' });
  window.JCS2_TIPS = [
    C('tip-rich', '돈', '5년 안에 부자가 되는 방법', 'How to Build Wealth in 5 Years', '오늘 시작하는 돈 습관 10가지', '10 Money Habits to Start Today',
`나가는 돈부터 적어라|새는 곳이 보여야 막을 수 있다.|Track every expense|You can't fix a leak you can't see.
비싼 빚부터 갚아라|이자가 줄면 숨통이 트인다.|Pay off costly debt first|Less interest, more breathing room.
월급날 먼저 저축하라|쓰고 남기려 하면 남지 않는다.|Save on payday|What you plan to save later rarely stays.
비상금을 따로 두어라|급한 일이 계획을 무너뜨리지 않는다.|Keep an emergency fund|One bad day won't break your plan.
잘하는 일을 상품으로 만들어라|수입의 문이 하나 더 열린다.|Turn your skill into a product|Open a second door for income.
모르는 것에 돈을 넣지 마라|설명할 수 없다면 아직 때가 아니다.|Don't fund what you don't understand|If you can't explain it, wait.
매달 하나씩 배워라|배운 것은 아무도 가져가지 못한다.|Learn one new thing a month|No one can take away what you know.
약속한 시간을 지켜라|신용은 돈보다 먼저 쌓인다.|Be on time|Trust builds up before money does.
몸을 먼저 챙겨라|오래 벌려면 오래 건강해야 한다.|Look after your body|To earn for long, stay well for long.
일 년에 한 번 계획을 고쳐라|목표가 맞아야 걸음도 맞는다.|Review your plan every year|Right goal, right steps.`,
      '기록|Track,저축|Save,준비|Prepare,성장|Grow', '부자는 하루에 되지 않지만, 습관은 오늘 시작된다.', 'Wealth takes years. The habit starts today.'),

    C('tip-people', '사람', '좋은 사람을 알아보는 10가지 눈', '10 Ways to Spot Good People', '사람 잘 보는 방법, 말보다 행동을 보세요', 'Watch what they do, not what they say',
`작은 약속을 지키는지 보라|큰 약속은 작은 약속에서 미리 보인다.|See if they keep small promises|Small promises foretell the big ones.
없는 사람 이야기를 어떻게 하는지 보라|내가 없을 때의 내 이야기도 그와 같다.|Hear how they speak of the absent|That is how they will speak of you.
식당에서 어떻게 말하는지 보라|아쉬울 것 없는 자리에서 본모습이 나온다.|Watch how they treat servers|Character shows when nothing is at stake.
틀렸을 때 뭐라고 하는지 들어라|미안하다는 말이 쉬운 사람이 드물다.|Listen when they are wrong|An honest sorry is rare.
내 기쁜 소식에 짓는 표정을 보라|함께 기뻐하는 일이 함께 슬퍼하기보다 어렵다.|Share good news and watch|Sharing joy is harder than sharing tears.
거절했을 때 태도를 보라|싫다는 말을 존중하는 사람이 오래 간다.|Say no and see what happens|Those who respect a no will last.
질문을 하는지 보라|관심은 물음표로 나타난다.|Notice if they ask questions|Interest comes with a question mark.
화가 났을 때를 보라|화를 내는 방식이 그 사람의 바닥이다.|See them when they are angry|Anger shows where the floor is.
돈과 시간을 어떻게 쓰는지 보라|마음이 있는 곳에 지갑과 달력이 열린다.|Look at their money and time|Both follow what the heart values.
함께한 뒤의 내 기분을 보라|좋은 사람은 만난 뒤에 힘이 남는다.|Check how you feel afterward|Good people leave you with energy.`,
      '약속|Promises,말|Words,태도|Attitude,시간|Time', '좋은 사람을 찾는 눈은 나를 돌아보는 거울이 된다.', 'The eye that finds good people also looks inward.'),

    C('tip-light', '인생', '인생을 가볍게 사는 7가지 방법', '7 Ways to Live Lightly', '인생은 이렇게 사는 게 좋다', 'A simpler way to live well',
`비교는 어제의 나와 하라|남의 속도는 내 길에 맞지 않는다.|Compare only with yesterday's you|Someone else's pace won't fit your road.
할 수 있는 것만 손에 쥐어라|바꿀 수 없는 일은 내려놓아도 된다.|Hold only what you can change|You may set the rest down.
좋아하는 일을 달력에 먼저 적어라|남는 시간은 저절로 생기지 않는다.|Schedule joy first|Spare time never appears by itself.
물건을 하나 들이면 하나를 보내라|비운 자리에 숨 쉴 틈이 생긴다.|One thing in, one thing out|Empty space gives you room to breathe.
고맙다는 말을 미루지 마라|마음은 말로 건너가야 닿는다.|Say thank you now|Feelings arrive only when spoken.
서두르는 날일수록 천천히 걸어라|걸음이 느려지면 생각도 가라앉는다.|Walk slowly on busy days|Slow steps settle the mind.
잘 쉬는 법을 배워라|쉼도 연습해야 는다.|Learn how to rest|Rest takes practice, too.`,
      '비움|Let go,감사|Thanks,느림|Slow down,쉼|Rest', '가벼운 짐이 멀리 간다.', 'Light bags travel far.'),

    C('tip-fifty', '인생', '50이 넘어 알게 된 7가지', '7 Things I Learned After 50', '살아 보니 비로소 보이는 것들', 'What only time can teach',
`조언은 물어볼 때만 하라|묻지 않은 답은 잔소리로 들린다.|Give advice only when asked|An unasked answer sounds like nagging.
자식의 길은 자식의 것이다|기대를 줄이면 대화가 늘어난다.|Your children own their path|Expect less and you will talk more.
맞지 않는 사이는 멀리 두어라|거리를 두는 것도 예의다.|Keep distance when it doesn't fit|Distance can be a form of courtesy.
내 돈은 내가 지켜라|노후의 자존심은 준비에서 나온다.|Guard your own money|Dignity in old age is prepared early.
건강은 미루면 비싸진다|오늘의 산책이 가장 싼 약이다.|Health gets costly when delayed|Today's walk is the cheapest care.
말을 줄이면 실수도 준다|듣는 사람 곁에 사람이 모인다.|Speak less, regret less|People gather around a listener.
혼자 노는 법을 익혀라|혼자가 편한 사람이 함께여도 편하다.|Learn to enjoy being alone|At ease alone, at ease with others.`,
      '거리|Distance,건강|Health,돈|Money,말|Words', '늦게 안 것도 오늘부터 쓰면 늦지 않다.', 'Late wisdom still works if you use it today.'),

    C('tip-affection', '마음', '사랑이 고플 때 나타나는 10가지 모습', '10 Signs You Are Craving Affection', '애정 결핍, 내 마음을 알아보는 글이에요 (진단이 아니에요)', 'A gentle self-check, not a diagnosis',
`답장이 늦으면 불안해진다|읽음 표시 하나에 하루가 흔들린다.|Late replies make you anxious|One "read" mark can shake your day.
사랑받는지 자꾸 확인한다|들어도 금세 다시 묻고 싶어진다.|You keep asking for proof|You hear it, then need to hear it again.
거절이 유난히 아프다|작은 거절도 나를 싫어한다는 말로 들린다.|Rejection hurts deeply|A small no sounds like dislike.
싫어도 싫다고 못 한다|미움받을까 봐 먼저 맞춘다.|You can't say no|You give in for fear of being disliked.
상대를 나보다 앞에 둔다|내 필요는 늘 다음 차례가 된다.|You put others first, always|Your own needs keep waiting.
혼자 있는 시간이 힘들다|조용해지면 버려진 기분이 든다.|Being alone feels heavy|Silence feels like being left.
질투가 쉽게 올라온다|상대의 다른 관계가 마음에 걸린다.|Jealousy comes easily|Their other friends worry you.
내 가치를 자주 의심한다|칭찬을 들어도 믿기 어렵다.|You doubt your worth|Praise is hard to believe.
빨리 가까워지고 빨리 지친다|마음을 한꺼번에 쏟는다.|You rush in and burn out|You pour out your heart at once.
내 감정을 설명하기 어렵다|서운함이 화로 먼저 나온다.|Your feelings are hard to name|Hurt comes out as anger first.`,
      '알아차리기|Notice,말하기|Speak,돌보기|Self-care,도움 받기|Get help', '이런 마음은 바뀔 수 있어요. 많이 힘들면 전문가와 이야기해 보세요.', 'This can change. If it feels heavy, talk to a professional.',
      '클리블랜드 클리닉 「Anxious Attachment Style」 참고, 새로 씀|https://health.clevelandclinic.org/anxious-attachment-style'),

    C('tip-fat', '건강', '지방을 줄이는 8가지 생활 습관', '8 Daily Habits for Losing Fat', '달리기만큼 중요한 하루의 습관', 'What you do all day matters, too',
`일곱 시간 넘게 자라|잠이 모자라면 식욕이 커지기 쉽다.|Sleep seven hours or more|Poor sleep can raise your appetite.
일주일에 두 번 근력 운동을 하라|근육을 지켜야 쓰는 힘도 지켜진다.|Lift twice a week|Keep muscle to keep burning energy.
일주일에 150분 숨차게 움직여라|빠르게 걷기도 좋은 운동이다.|Move 150 minutes a week|Brisk walking counts.
끼니마다 단백질을 나누어 먹어라|두부, 생선, 달걀이 든든함을 준다.|Spread protein across meals|Tofu, fish, and eggs keep you full.
단 음료를 물로 바꿔라|마시는 열량은 배가 잘 부르지 않는다.|Swap sweet drinks for water|Liquid calories don't fill you up.
콩과 채소로 섬유질을 채워라|천천히 소화되어 배부름이 오래간다.|Fill up on fiber|Beans and vegetables digest slowly.
먹은 것을 며칠만 적어 보라|적으면 습관이 눈에 보인다.|Write down what you eat|A few days will show the pattern.
천천히 빼라|일주일에 0.5~1kg씩 뺀 사람이 더 잘 지킨다.|Lose it slowly|1 to 2 pounds a week is easier to keep off.`,
      '잠|Sleep,근육|Muscle,단백질|Protein,기록|Track', '빠른 방법보다 오래 할 수 있는 방법이 이긴다.', 'The habit you can keep beats the fast one.',
      '미국 질병통제예방센터(CDC)·클리블랜드 클리닉 자료 참고, 새로 씀|https://www.cdc.gov/healthy-weight-growth/losing-weight'),

    C('tip-belly', '건강', '뱃살을 줄이는 8가지 방법', '8 Ways to Trim Your Belly', '뱃살만 골라 뺄 수는 없어요. 온몸이 줄면 배도 줄어요', "You can't target belly fat, but you can lose it",
`윗몸일으키기만 믿지 마라|배 근육은 세지지만 뱃살만 빠지지는 않는다.|Don't count on sit-ups alone|They build muscle, not a flat belly.
숨찬 운동을 꾸준히 하라|온몸의 지방이 줄어야 배도 들어간다.|Do regular cardio|The belly shrinks as the body does.
근력 운동을 더하라|일주일에 두세 번이면 충분하다.|Add strength training|Two or three times a week will do.
더해진 당을 살펴라|소스와 시리얼 속에도 숨어 있다.|Look for added sugar|It hides in sauces and cereals.
술을 줄여라|많이 마실수록 뱃살과 가까워진다.|Cut back on alcohol|Heavy drinking is linked to belly fat.
흰 빵 대신 통곡물을 골라라|덜 깎은 곡식이 배를 오래 채운다.|Choose whole grains|They keep you full for longer.
밤에 먹는 시간을 정해 끊어라|늦은 시간에 많이 먹기 쉽다.|Set a kitchen closing time|It is easy to overeat at night.
스트레스를 풀 길을 만들어라|깊은 숨과 산책도 좋은 방법이다.|Find a way to unwind|Try deep breathing or a walk.`,
      '움직임|Move,통곡물|Whole grains,절주|Less alcohol,숨|Breathe', '배는 마지막에 들어가도, 건강은 먼저 좋아진다.', 'Your health improves before your belt does.',
      '클리블랜드 클리닉 「Belly Fat」 자료 참고, 새로 씀|https://health.clevelandclinic.org/tips-for-losing-belly-fat'),

    C('tip-circulation', '건강', '피가 잘 돌게 하는 8가지 습관', '8 Habits for Better Circulation', '혈액순환을 돕는 하루 습관', 'Small daily moves for healthy blood flow',
`매일 걸어라|종아리가 움직이면 피가 심장으로 올라간다.|Walk every day|Working calves push blood back up.
오래 앉았다면 일어나라|잠깐 서서 다리를 풀어 주자.|Stand up after long sitting|Take a moment to loosen your legs.
발목을 까딱여라|자리에서도 종아리를 움직일 수 있다.|Pump your ankles|You can work your calves in your seat.
쉴 때 다리를 올려라|엉덩이보다 높으면 피가 돌아오기 쉽다.|Raise your legs at rest|Above the hips, gravity helps.
담배를 끊어라|니코틴은 혈관을 좁힌다.|Quit smoking|Nicotine tightens blood vessels.
싱겁게 먹어라|짠 음식은 붓기와 혈압을 올린다.|Eat less salt|Salt adds to swelling and pressure.
알맞은 몸무게를 지켜라|몸이 무거우면 다리 정맥이 힘들다.|Keep a healthy weight|Extra weight strains leg veins.
압박 양말은 물어보고 신어라|몸에 따라 맞지 않는 사람도 있다.|Ask before using compression socks|They are not right for everyone.`,
      '걷기|Walk,올리기|Raise,금연|Quit smoking,싱겁게|Less salt', '다리가 자주 저리거나 붓고 차가우면 병원에서 확인하세요.', 'If your legs often feel numb, swollen, or cold, see a doctor.',
      '클리블랜드 클리닉 「Blood Circulation」 자료 참고, 새로 씀|https://health.clevelandclinic.org/how-to-improve-blood-circulation-naturally/'),

    C('tip-sunscreen', '피부', '선크림 제대로 바르는 8단계', 'How to Apply Sunscreen in 8 Steps', '바르는 양과 때만 알아도 달라져요', 'The right amount at the right time',
`SPF 30 이상을 골라라|UVA와 UVB를 함께 막는지 확인하자.|Pick SPF 30 or higher|Check that it blocks both UVA and UVB.
나가기 15분 전에 발라라|피부에 자리 잡을 시간을 준다.|Apply 15 minutes before going out|Give it time to settle in.
얼굴에는 손가락 두 개 길이만큼|검지와 중지에 길게 짠 양이 알맞다.|Use two finger lengths for the face|Squeeze it along two fingers.
몸에는 30ml쯤 넉넉하게|소주잔으로 반 잔이 조금 넘는 양이다.|Use a shot glass for the body|About 1 ounce covers exposed skin.
귀와 목, 발등을 챙겨라|가장 자주 빠뜨리는 곳이다.|Don't miss ears, neck, and feet|These spots are easy to forget.
입술에도 발라라|SPF 30 이상 립밤을 쓰면 된다.|Protect your lips|Use a lip balm with SPF 30 or more.
2시간마다 다시 발라라|땀을 흘리거나 물에서 나오면 바로 바른다.|Reapply every two hours|And right after sweating or swimming.
흐린 날과 겨울에도 발라라|구름이 자외선을 다 막지는 못한다.|Wear it on cloudy and winter days|UV rays still reach your skin.`,
      '넉넉히|Enough,미리|Early,다시|Again,매일|Daily', '가장 좋은 선크림은 매일 바르는 선크림이다.', 'The best sunscreen is the one you wear every day.',
      '미국피부과학회(AAD) 「How to apply sunscreen」 참고, 새로 씀|https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/how-to-apply-sunscreen'),

    C('tip-food', '건강', '몸에 좋은 음식 9가지', '9 Foods That Are Good for You', '특별한 약보다 매일의 밥상', 'Everyday foods over miracle cures',
`여러 색 채소|과일과 합쳐 하루 400g 이상이 목표다.|Colorful vegetables|With fruit, aim for 400 g a day.
제철 과일|주스보다 통째로 먹는 편이 든든하다.|Seasonal fruit|Whole fruit fills you more than juice.
현미와 귀리|덜 깎은 곡식에 섬유질이 남아 있다.|Brown rice and oats|Whole grains keep their fiber.
콩과 렌틸|식물 단백질과 섬유질을 함께 준다.|Beans and lentils|Plant protein and fiber in one.
견과 한 줌|소금 없는 것으로 고르자.|A handful of nuts|Choose the unsalted kind.
생선|몸에 좋은 불포화 지방이 들어 있다.|Fish|A source of healthy unsaturated fat.
올리브유와 콩기름|버터 대신 쓰기 좋은 기름이다.|Olive and soybean oil|Good swaps for butter.
두부와 달걀|부담 없이 챙기는 단백질이다.|Tofu and eggs|Easy, everyday protein.
물|단 음료를 물로 바꾸면 당이 줄어든다.|Water|Replace sweet drinks and cut sugar.`,
      '색깔|Color,통곡물|Whole grains,콩|Beans,물|Water', '하나를 많이보다 여러 가지를 골고루.', 'A little of many beats a lot of one.',
      '세계보건기구(WHO) 「Healthy diet」 참고, 새로 씀|https://www.who.int/news-room/fact-sheets/detail/healthy-diet'),

    C('tip-lower', '건강', '하체 비만, 이것부터 시작하는 8가지', '8 First Steps for a Lighter Lower Body', '다리만 빼는 운동은 없어요. 습관부터 바꿔요', 'No exercise slims legs alone. Start with habits',
`한 시간마다 일어나라|오래 앉아 있는 시간부터 줄인다.|Stand up every hour|Start by sitting less.
빠르게 걸어라|15분씩 일주일에 세 번이면 첫걸음으로 좋다.|Walk briskly|Start with 15 minutes, three times a week.
의자에서 앉았다 일어나라|허벅지와 엉덩이를 함께 쓴다.|Sit and stand from a chair|It works your thighs and hips.
계단을 골라라|따로 시간을 내지 않아도 운동이 된다.|Take the stairs|Exercise without extra time.
까치발을 들었다 내려라|양치하는 동안에도 할 수 있다.|Do calf raises|Even while brushing your teeth.
싱겁게 먹어라|짠 음식은 몸을 붓게 한다.|Go easy on salt|Salty food makes you swell.
자기 전 다리를 올려라|하루 동안 쌓인 무거움이 풀린다.|Raise your legs before bed|Let the day's heaviness go.
몸무게보다 둘레를 재라|한 달에 한 번이면 충분하다.|Measure, don't just weigh|Once a month is enough.`,
      '일어나기|Stand,걷기|Walk,근력|Strength,싱겁게|Less salt', '한쪽 다리만 붓거나 아프면 운동보다 병원이 먼저예요.', 'If one leg swells or hurts, see a doctor before you exercise.',
      '미국 질병통제예방센터(CDC)·클리블랜드 클리닉 자료 참고, 새로 씀|https://www.cdc.gov/healthy-weight-growth/losing-weight'),

    C('tip-donguibogam', '건강', '『동의보감』에서 찾은 건강 습관 10가지', '10 Health Habits from Donguibogam', '허준이 1613년에 펴낸 책 속 옛사람의 지혜', "Old wisdom from Heo Jun's 1613 medical classic",
`말을 아껴라|말을 줄여 몸속 기운을 기른다고 했다.|Spare your words|Speaking less was said to nurture inner energy.
담백하게 먹어라|진한 맛을 줄이라고 했다.|Eat plain food|The book advises lighter flavors.
화를 다스려라|성내지 않는 것이 몸을 돌보는 일이라 했다.|Calm your anger|Letting go of anger was a way to care for the body.
생각을 줄여라|걱정이 많으면 마음이 지친다고 보았다.|Think less, worry less|Too much worry was seen to tire the mind.
먹고 나서 백 걸음을 걸어라|배부르면 걸으라는 옛 노래가 실려 있다.|Walk a hundred steps after meals|An old verse in the book says so.
손으로 배를 문질러라|밥을 먹은 뒤 자주 하라고 했다.|Rub your belly|A habit suggested after eating.
머리를 자주 빗어라|날마다 하는 작은 돌봄으로 꼽았다.|Comb your hair often|One of the small daily cares.
이를 자주 맞부딪쳐라|날마다 하라고 권한 작은 습관이다.|Tap your teeth together|A small habit the book recommends.
자기 전에 발을 씻어라|밤에 발을 씻고 누우라고 했다.|Wash your feet before bed|Then lie down for the night.
밤술과 새벽 화를 피하라|가장 먼저 삼갈 일로 꼽았다.|Avoid late drinks and morning anger|Named among the first things to avoid.`,
      '담백|Plain,걷기|Walk,평온|Calm,절제|Restraint', '400년 전 책도 큰 비결보다 작은 습관을 말한다.', 'Even a 400-year-old book speaks of small habits.',
      '『동의보감』 내경편 권1 「신형」의 섭양요결·선현격언을 풀어 새로 씀. 옛 의학책의 내용이며 치료법이 아니에요.|https://zh.wikisource.org/zh-hans/%E6%9D%B1%E9%86%AB%E5%AF%B6%E9%91%92/%E5%85%A7%E6%99%AF%E7%AF%87%E4%B8%80'),
  ];
})();
