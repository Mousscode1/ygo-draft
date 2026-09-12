// Listes de "staples" génériques (cartes jouables dans la plupart des decks),
// résolues en passcodes via la base YGOPRODeck. Objectif : exhaustivité.
// Les noms doivent correspondre EXACTEMENT au set_name anglais de l'API.

export const STAPLE_MONSTERS = [
  // Hand traps / floodgates mobiles
  "Ash Blossom & Joyous Spring", "Ghost Ogre & Snow Rabbit", "Ghost Belle & Haunted Mansion",
  "Ghost Reaper & Winter Cherries", "Droll & Lock Bird", "Maxx \"C\"", "Nibiru, the Primal Being",
  "Effect Veiler", "D.D. Crow", "Skull Meister", "Retaliating \"C\"", "PSY-Framegear Gamma",
  "Fantastical Dragon Phantazmay", "Artifact Lancea",
  // Boss / relance générique en main
  "Gorz the Emissary of Darkness", "Tragoedia", "Battle Fader", "Swift Scarecrow",
  "Marshmallon", "Spirit Reaper", "Kuriboh", "Winged Kuriboh",
  // Chaos / DARK toolbox
  "Black Luster Soldier - Envoy of the Beginning", "Chaos Emperor Dragon - Envoy of the End",
  "Chaos Sorcerer", "Dark Armed Dragon", "Tour Guide From the Underworld", "Dark Grepher",
  "Armageddon Knight", "Night Assailant",
  // Recruteurs / recherche
  "Sangan", "Witch of the Black Forest", "Mystic Tomato", "Shining Angel", "Giant Rat",
  "Flying Kamakiri #1", "UFO Turtle", "Pyramid Turtle", "Nimble Momonga",
  "Mother Grizzly", "The Snake Hair",
  // Contrôle / disruption
  "Breaker the Magical Warrior", "Exiled Force", "Card Trooper", "Morphing Jar",
  "Cyber Dragon", "Thunder King Rai-Oh", "Banisher of the Radiance", "Fossil Dyna Pachycephalo",
  "Doomcaliber Knight", "Snipe Hunter", "Neo-Spacian Grand Mole", "D.D. Warrior Lady",
  "D.D. Assailant", "Man-Eater Bug", "Penguin Soldier", "Old Vindictive Magician",
  "Magician of Faith", "Ryko, Lightsworn Hunter", "Mask of Darkness",
  // Gros beaters vanilla/quasi-vanilla génériques
  "Zombyra the Dark", "Berserk Gorilla", "Goblin Attack Force", "Mad Dog of Darkness",
  "Gene-Warped Warwolf", "Vorse Raider", "Archfiend Soldier", "Blade Knight",
  "Mechanicalchaser", "The Fiend Megacyber", "Jinzo", "Airknight Parshath",
  "Kycoo the Ghost Destroyer", "Blast Sphere",
  // Monarques
  "Mobius the Frost Monarch", "Raiza the Storm Monarch", "Caius the Shadow Monarch",
  "Thestalos the Firestorm Monarch", "Granmarg the Rock Monarch", "Zaborg the Thunder Monarch",
  "Vanity's Fiend", "Majesty's Fiend",
  // Tuners / moteur Synchro générique
  "Plaguespreader Zombie", "Glow-Up Bulb", "Spore", "Junk Synchron", "Krebons",
  "Tuningware", "Quillbolt Hedgehog", "Doppelwarrior", "Level Eater", "Debris Dragon",
  "Effect Veiler", "Mathematician", "Summoner Monk", "Magical Merchant", "Cardcar D",
  "Reborn Tengu", "Rescue Cat", "Rescue Rabbit", "Dandylion", "Lonefire Blossom",
  "Snowman Eater", "Treeborn Frog", "Dupe Frog", "Swap Frog", "Ronintoadin", "Grandsoil the Elemental Lord",
];

export const STAPLE_SPELLS = [
  // Pioche / recherche
  "Pot of Greed", "Graceful Charity", "Pot of Duality", "Pot of Avarice", "Pot of Desires",
  "Pot of Extravagance", "Pot of Prosperity", "Upstart Goblin", "Reinforcement of the Army",
  "Foolish Burial", "Allure of Darkness", "Trade-In", "Magical Mallet", "Painful Choice",
  "Card Destruction", "Hand Destruction", "Reload", "Card of Demise", "Card of Sanctity",
  "Gold Sarcophagus", "Different Dimension Capsule", "Terraforming", "Set Rotation",
  "The Warrior Returning Alive", "Salvage", "Dark Factory of Mass Production",
  "Magical Stone Excavation", "Spell Reproduction", "Recycle", "Reasoning", "Monster Gate",
  // Destruction / removal
  "Dark Hole", "Raigeki", "Lightning Vortex", "Smashing Ground", "Fissure", "Hammer Shot",
  "Tribute to the Doomed", "Nobleman of Crossout", "Nobleman of Extermination", "Shield Crush",
  "Soul Release", "Swords of Revealing Light", "Swords of Concealing Light",
  "Mystical Space Typhoon", "Cosmic Cyclone", "Twin Twisters", "Harpie's Feather Duster",
  "Heavy Storm", "Giant Trunade", "Lightning Storm", "Burial from a Different Dimension",
  // Réanimation / vol
  "Monster Reborn", "Premature Burial", "Change of Heart", "Brain Control", "Mind Control",
  "Snatch Steal", "Creature Swap", "Enemy Controller", "Soul Exchange", "Owner's Seal",
  // Protection / combat tricks
  "Book of Moon", "Book of Eclipse", "Forbidden Chalice", "Forbidden Lance", "Forbidden Dress",
  "Forbidden Droplet", "Rush Recklessly", "Poison of the Old Man", "Scapegoat", "Double Summon",
  "Limiter Removal", "Ekibyo Drakmord",
  // Floodgates / terrains "spell"
  "Level Limit - Area B", "Dimensional Fissure", "Deck Lockdown",
  // Équipements génériques
  "United We Stand", "Mage Power", "Axe of Despair", "Big Bang Shot", "Fairy Meteor Crush",
  "Megamorph", "Sword of Deep-Seated", "Malevolent Nuzzler", "Cestus of Dagla", "Blustering Winds",
  // Fusion / niveau
  "Instant Fusion", "Polymerization", "Future Fusion", "Miracle Fusion",
  // Terrains / floodgates spell
  "Chicken Game", "Mystic Mine", "Soul Absorption", "One Day of Peace", "Gravekeeper's Servant",
  // Modernes génériques
  "Called by the Grave", "Crossout Designator", "Triple Tactics Talent", "Foolish Burial Goods",
];

export const STAPLE_TRAPS = [
  // Battle traps
  "Mirror Force", "Dimensional Prison", "Sakuretsu Armor", "Widespread Ruin",
  "Magic Cylinder", "Ring of Destruction", "Mirror Wall", "Draining Shield", "Negate Attack",
  "Scrap-Iron Scarecrow", "Waboku", "Threatening Roar", "Half or Nothing",
  "Quaking Mirror Force", "Blazing Mirror Force", "Drowning Mirror Force", "Storming Mirror Force",
  "Radiant Mirror Force", "Dimensional Barrier",
  // Trap Holes
  "Trap Hole", "Bottomless Trap Hole", "Treacherous Trap Hole", "Floodgate Trap Hole",
  "Time-Space Trap Hole", "Void Trap Hole", "Trap Hole of Spikes", "Traptrix Trap Hole Nightmare",
  // Removal / bounce
  "Torrential Tribute", "Compulsory Evacuation Device", "Karma Cut", "Raigeki Break",
  "Phoenix Wing Wind Blast", "Dust Tornado", "Chain Disappearance", "Divine Wrath",
  // Negations / counters
  "Solemn Judgment", "Solemn Warning", "Solemn Strike", "Seven Tools of the Bandit",
  "Dark Bribe", "Magic Jammer", "Horn of Heaven", "Trap Stun", "Fiendish Chain",
  "Breakthrough Skill", "Bottomless Shifting Sand",
  // Floodgates
  "Skill Drain", "Vanity's Emptiness", "Anti-Spell Fragrance", "Mask of Restrict",
  "Royal Decree", "Royal Oppression", "Gravity Bind",
  "Wall of Revealing Light", "Macro Cosmos", "There Can Be Only One",
  "Summon Limit", "Xing Zhen Hu", "Ordeal of a Traveler", "Chain Destruction",
  // Réanimation / valeur
  "Call of the Haunted", "Return from the Different Dimension", "Escape from the Dark Dimension",
  "Metal Reflect Slime", "Starlight Road", "Ceasefire", "Just Desserts", "Michizure",
  // Modernes staples
  "Infinite Impermanence", "Evenly Matched", "Solemn Strike", "Lost Wind",
];

// Extra Deck générique : Synchros & Xyz jouables avec du matériel générique
// (pas d'archétype requis). Pour le cube "generic-extra" et le pool Blind Draft.
export const EXTRA_GENERIC = [
  // ── Synchros génériques ──
  "Stardust Dragon", "Black Rose Dragon", "Scrap Dragon", "Ancient Fairy Dragon",
  "Brionac, Dragon of the Ice Barrier", "Goyo Guardian", "Junk Warrior", "Armory Arm",
  "Formula Synchron", "Colossal Fighter", "Red Dragon Archfiend", "Thought Ruler Archfiend",
  "Mist Wurm", "Trishula, Dragon of the Ice Barrier", "Black-Winged Dragon", "Dark End Dragon",
  "Light End Dragon", "T.G. Hyper Librarian", "Michael, the Arch-Lightsworn", "Crimson Blader",
  "Scrap Twin Dragon", "Star Eater", "PSY-Framelord Omega", "Coral Dragon", "Clear Wing Synchro Dragon",
  "Ally of Justice Catastor", "Stardust Spark Dragon", "Cosmic Blazar Dragon", "Shooting Star Dragon",
  "Life Stream Dragon", "Explosive Magician", "Magical Android", "Tempest Magician", "Nitro Warrior",
  "Turbo Warrior", "Gaia Knight, the Force of Earth", "X-Saber Wayne", "Naturia Beast",
  "Naturia Barkion", "Blackwing Armor Master", "Iron Chain Dragon", "Chaos King Archfiend",
  "Dewloren, Tiger King of the Ice Barrier", "Ancient Sacred Wyvern",
  // ── Xyz génériques ──
  "Number 39: Utopia", "Number C39: Utopia Ray", "Number 101: Silent Honor ARK", "Gagaga Cowboy",
  "Maestroke the Symphony Djinn", "Number 50: Blackship of Corn", "Steelswarm Roach",
  "Number 106: Giant Hand", "Diamond Dire Wolf", "Abyss Dweller", "Castel, the Skyblaster Musketeer",
  "Cairngorgon, Antiluminescent Knight", "Tornado Dragon", "Number 41: Bagooska the Terribly Tired Tapir",
  "Leviair the Sea Dragon", "Wind-Up Zenmaines", "Number 17: Leviathan Dragon", "Daigusto Emeral",
  "Lavalval Chain", "M-X-Saber Invoker", "Evolzar Laggia", "Evolzar Dolkka", "Gagaga Samurai",
  "Number 61: Volcasaurus", "Photon Papilloperative", "Number 80: Rhapsody in Berserk",
  "Constellar Pleiades", "Number 47: Nightmare Shark", "Gem-Knight Pearl",
  "Number 30: Acid Golem of Destruction", "Blade Armor Ninja", "Temtempo the Percussion Djinn",
  "Number 20: Giga-Brilliant", "Grenosaurus", "King of the Feral Imps", "Number 82: Heartlandraco",
  "Number 66: Master Key Beetle", "Bujintei Tsukuyomi", "Dark Rebellion Xyz Dragon",
  "Number 38: Hope Harbinger Dragon Titanic Galaxy",
];

// Terrains génériques (boost par ATTRIBUT ou effets de terrain universels).
export const GENERIC_FIELDS = [
  "Molten Destruction", "A Legendary Ocean", "Umiiruka", "Umi", "Mountain", "Sogen", "Yami",
  "Forest", "Wasteland", "Rising Air Current", "Gaia Power", "Luminous Spark", "Mystic Plasma Zone",
  "Chorus of Sanctuary", "Field Barrier", "Necrovalley", "Pandemonium",
];

// Monstres Normaux (vanilla) génériques — beaters et matériel de sacrifice
// jouables dans n'importe quel deck (attributs/types variés).
export const GENERIC_NORMALS = [
  "Alexandrite Dragon", "Luster Dragon", "Luster Dragon #2", "Gemini Elf", "7 Colored Fish",
  "Neo the Magic Swordsman", "Giant Red Seasnake", "Uraby", "Master Kyonshee", "Summoned Skull",
  "Blue-Eyes White Dragon", "Dark Magician", "Red-Eyes Black Dragon", "Battle Ox",
  "La Jinn the Mystical Genie of the Lamp", "Giant Soldier of Stone", "Mystical Elf", "Ansatsu",
  "Rogue Doll", "Beaver Warrior", "Skull Red Bird", "Cyber-Tech Alligator",
];

// Classiques génériques des ères DM / GX / 5D's ABSENTS des Battle Packs.
export const CLASSIC_EXTRAS = [
  // DM — monstres
  "Don Zaloog", "Tsukuyomi", "Fiber Jar", "Morphing Jar #2", "Reflect Bounder", "Skilled Dark Magician",
  "Marauding Captain", "Gearfried the Iron Knight", "Firewing Pegasus", "Mad Sword Beast", "Yata-Garasu",
  "Fenrir", "Newdoria", "Aussa the Earth Charmer", "Hiita the Fire Charmer", "Spirit of Flames",
  "Gyaku-Gire Panda", "Amazoness Swords Woman", "Sonic Duck", "Hane-Hane", "Dream Clown", "Cannon Soldier",
  "Catapult Turtle", "Lava Golem", "Grand Tiki Elder", "Kaiser Sea Horse", "Mystical Beast of Serket",
  "The Legendary Fisherman", "Gigantes", "Green Baboon, Defender of the Forest", "D.D. Survivor",
  // DM — magies
  "Delinquent Duo", "Confiscation", "The Forceful Sentry", "Mystik Wok", "Messenger of Peace", "Metalmorph",
  "Black Pendant", "Premature Return", "Emblem of Dragon Destroyer", "Stray Lambs",
  // DM — pièges
  "Imperial Order", "Royal Command", "Enchanted Javelin",
  // GX — monstres
  "Cyber-Stein", "Manju of the Ten Thousand Hands", "Sonic Bird", "Zombie Master", "Il Blud", "Goblin Zombie",
  "Golem Sentry", "Elemental HERO Stratos", "Destiny HERO - Malicious", "Destiny HERO - Disk Commander",
  "Honest", "Wulf, Lightsworn Beast", "Judgment Dragon", "Volcanic Shell", "Gravekeeper's Spy",
  "Gravekeeper's Commandant",
  // GX — magies
  "Emergency Teleport", "Destiny Draw", "Charge of the Light Brigade", "Solar Recharge", "Overload Fusion",
  "Parallel World Fusion", "Cold Wave", "Gemini Spark",
  // GX — pièges
  "Trap Dustshoot", "Beckoning Light",
  // 5D's
  "Quickdraw Synchron", "Nitro Synchron", "Turbo Synchron", "Tytannial, Princess of Camellias",
  "One for One", "Symbol of Heritage", "Deck Devastation Virus",
  // ── Ajouts vague 2 ──
  // DM — monstres
  "Injection Fairy Lily", "Twin-Headed Behemoth", "Sinister Serpent", "Exarion Universe",
  "King Tiger Wanghu", "Des Lacooda", "Guardian Sphinx", "Legendary Jujitsu Master",
  "Enraged Battle Ox", "Buster Blader", "Dark Magician Girl", "Jinzo - Returner",
  // GX — monstres
  "Ancient Gear Golem", "Ancient Gear Beast", "Green Gadget", "Red Gadget", "Yellow Gadget",
  "Chimeratech Fortress Dragon", "Cyber Valley", "Elemental HERO Neos Alius",
  // 5D's — monstres
  "Genex Ally Birdman", "Chaos-End Master", "Gravekeeper's Descendant",
  // Magies
  "My Body as a Shield", "Fires of Doomsday", "A Feather of the Phoenix", "Burden of the Mighty",
  // Pièges
  "Eradicator Epidemic Virus", "Crush Card Virus",
];

// Cartes liées à un TYPE ou un ATTRIBUT (support, recherche, boost, floodgate,
// payoff). Pensées pour nourrir les decks « consistance » et les boons de Type/
// Attribut. Résolues par nom via l'API (les introuvables sont purgés au gen).
export const TYPE_ATTR_SUPPORT = [
  // ── Payoffs / floodgates génériques Type & Attribut ──
  "Rivalry of Warlords", "Gozen Match", "DNA Surgery", "DNA Transplant", "Solidarity",
  "Tribe-Infecting Virus", "Burst Breath", "Non Aggression Area", "Xing Zhen Hu",
  // ── Zombie ──
  "Book of Life", "Zombie World", "Pyramid of Wonders", "Call of the Mummy", "Mezuki",
  "Uni-Zombie", "Gozuki", "Shiranui Solitaire", "Necroworld Banshee",
  "Vampire Lord", "Vampire Genesis", "Red-Eyes Zombie Dragon", "Malevolent Mech - Goku En",
  "Doomking Balerdroch", "Zombie Power Struggle",
  // ── Dragon ──
  "Dragon's Mirror", "Dragon Ravine", "Mausoleum of White", "Cards of Consonance", "Dragon Shrine",
  "Dragon's Rebirth", "Stamping Destruction", "Divine Dragon Apocralyph", "The White Stone of Legend",
  "Red-Eyes Darkness Metal Dragon", "Lightpulsar Dragon", "Felgrand Dragon", "Divine Dragon Ragnarok",
  "The Melody of Awakening Dragon", "Kidmodo Dragon", "Return of the Dragon Lords", "Mound of the Bound Creator",
  "Interplanetarypurplythorny Dragon", "Chaos Zone",
  // ── Guerrier ──
  "The A. Forces", "Divine Sword - Phoenix Blade", "Command Knight", "Warrior Lady of the Wasteland",
  "Freed the Matchless General", "The Immortal Bushi", "Comrade Swordsman of Landstar", "Turret Warrior",
  "Field-Commander Rahz", "Heroic Challenger - Extra Sword", "Gemini Summoner", "Marauding Captain",
  // ── Machine ──
  "Machine Duplication", "Iron Call", "Machine King", "Machine King Prototype", "Roll Out!",
  "Commander Covington", "Ancient Gear Fortress", "Cyber Repair Plant",
  // ── Magicien (Spellcaster) ──
  "Magical Dimension", "Secret Village of the Spellcasters", "Magician's Circle", "Mystic Box",
  "Dark Magic Attack", "Magicians Unite", "Spell Power Grasp", "Magical Exemplar",
  "Diffusion Wave-Motion", "Defender, the Magical Knight", "Skilled White Magician", "Magical Contract Door",
  // ── Démon (Fiend) ──
  "Archfiend's Roar", "Falling Down", "Fiend Griefing", "Dark Necrofear", "Dark Ruler Ha Des",
  "Terrorking Archfiend", "Desrook Archfiend", "Skull Archfiend of Lightning", "Trance Archfiend",
  "Checkmate",
  // ── Bête / Bête-Guerrier / Bête-Ailée ──
  "Beast Soul Swap", "Wild Nature's Release", "Horn of the Unicorn", "Moja",
  "King of the Beasts", "Kalantosa, Mystical Beast of the Forest", "Gazelle the King of Mythical Beasts",
  "Manticore of Darkness", "Chakra", "Milus Radiant",
  "Icarus Attack", "Swallow's Nest", "Sonic Shooter", "Harpie's Pet Dragon",
  "Roc from the Valley of Haze", "Simorgh, Bird of Divinity", "Cyber Harpie Lady",
  // ── Aqua / Poisson / Serpent-de-Mer ──
  "Fish Depth Charge", "Oyster Meister", "Fish and Kicks", "Levia-Dragon - Daedalus", "Star Boy",
  "Tornado Wall", "Gora Turtle", "Aqua Spirit", "Deep Sea Diva", "Codarus", "Nightmare Penguin",
  // ── Reptile ──
  "Snake Rain", "Vennominaga the Deity of Poisonous Snakes", "Vennominon the King of Poisonous Snakes",
  "Evil Dragon Ananta", "Venom Swamp", "Venom Boa", "Gagagigo", "Cobra Jar",
  // ── Insecte ──
  "Insect Barrier", "Insect Imitation", "Verdant Sanctuary", "Pinch Hopper", "Howling Insect",
  "Insect Queen", "Cocoon of Evolution", "Multiplication of Ants", "Insect Knight", "Doom Dozer",
  "Chainsaw Insect",
  // ── Plante ──
  "Gigaplant", "Black Garden", "Mark of the Rose", "Seed of Deception", "Fragrance Storm",
  "Cactus Fighter", "Nettles", "Botanical Lion", "World Carrotweight Champion", "Copy Plant",
  // ── Roche ──
  "Canyon", "Block Golem", "Golem Dragon", "Stone Statue of the Aztecs", "Hieracosphinx",
  "Criosphinx", "Megarock Dragon", "Medusa Worm",
  // ── Tonnerre ──
  "Recycling Batteries", "Batteryman AA", "Batteryman D", "Thunder Dragon", "Pahunder", "Mahunder",
  "Denko Sekka", "Bolt Penguin",
  // ── Pyro ──
  "Ultimate Baseball Kid", "Flame Ruler", "Rekindling", "Solar Flare Dragon", "Royal Firestorm Guards",
  "Raging Flame Sprite", "Fire Trooper",
  // ── Elfe (Fairy) ──
  "The Sanctuary in the Sky", "Valhalla, Hall of the Fallen", "Cards from the Sky", "Archlord Kristya",
  "Nova Summoner", "Bountiful Artemis", "Herald of Orange Light", "Athena", "Splendid Venus",
  "Voltanis the Adjudicator", "Zeradias, Herald of Heaven", "Tethys, Goddess of Light",
  "The Agent of Creation - Venus", "Master Hyperion",
  // ── Dinosaure ──
  "Big Evolution Pill", "Jurassic World", "Fossil Dig", "Babycerasaurus", "Miracle Jurassic Egg",
  "Super Conductor Tyranno", "Black Tyranno", "Ultimate Tyranno", "Hyper Hammerhead", "Tyranno Infinity",
  "Gilasaurus", "Survival Instinct", "Frostosaurus", "Sabersaurus",
  // ── Psychique ──
  "Psi-Station", "Brain Research Lab", "Telekinetic Power Well", "Serene Psychic Witch", "Mind Master",
  "Hushed Psychic Cleric", "Psychic Commander", "Master Gig", "Overdrive Teleporter", "Esper Girl",
  "Silent Psychic Wizard",
  // ── LUMIÈRE ──
  "Bright Star Dragon", "Lumina, Lightsworn Summoner", "Soul of Purity and Light", "Light of Intervention",
  "Dawn Knight", "Hexa Spirit of the Ice Barrier",
  // ── TÉNÈBRES ──
  "Dark World Dealings", "Dark Eruption", "Dark Illusion", "Doom Shaman", "Dark Nephthys",
  "Van'Dalgyon the Dark Dragon Lord", "Dark Horus",
  // ── EAU ──
  "Moray of Greed", "Aqua Jet", "Big Wave Small Wave", "Spring of Rebirth", "Water Hazard",
  "White Night Queen",
  // ── FEU ──
  "Backfire", "UFO Turtle", "Firebird",
  // ── TERRE ──
  "Rock Bombardment", "The Rock Spirit",
  // ── VENT ──
  "Divine Wind of Mist Valley", "Roc from the Valley of Haze",

  // ══ Vague 2 : cartes GÉNÉRIQUES par Type/Attribut (monstres simples + support) ══
  // Dragon
  "Masked Dragon", "Troop Dragon", "Cave Dragon", "Spear Dragon", "Armored Lizard", "Koumori Dragon",
  "Hunter Dragon", "Curse of Dragon", "Luster Dragon #2", "Super Rejuvenation", "Dragon's Gunfire",
  "Element Dragon", "Alexandrite Dragon",
  // Guerrier
  "Warrior Dai Grepher", "D.D. Warrior", "Mataza the Zapper", "Dark Blade", "Gilford the Lightning",
  "Ninja Grandmaster Sasuke", "Marauding Captain", "Rocket Warrior", "Obnoxious Celtic Guard",
  // Machine
  "Proto-Cyber Dragon", "Heavy Mech Support Platform", "Perfect Machine King", "Blowback Dragon",
  "Barrel Dragon", "Slot Machine", "Cyber Dragon Zwei", "Ancient Gear Soldier",
  // Magicien
  "Apprentice Magician", "Blast Magician", "Magical Marionette", "Chaos Command Magician",
  "Dark Magician of Chaos", "Cosmo Queen", "Kycoo the Ghost Destroyer", "Rapid-Fire Magician",
  // Démon
  "Fiend's Sanctuary", "Giant Germ", "Opticlops", "Beast of Talwar", "Skull Knight #2",
  "Blazing Inpachi", "Zure, Knight of Dark World",
  // Bête / Bête-Guerrier / Bête-Ailée
  "Des Koala", "Nimble Musasabi", "Behemoth the King of All Animals", "Battle Ox", "Gazelle the King of Mythical Beasts",
  "Birdface", "Swift Birdman Joe", "Skull Mariner", "Harpie Lady 1",
  // Aqua / Poisson / Serpent-de-Mer
  "Abyss Soldier", "Mermaid Knight", "Amphibian Beast", "Space Mambo", "Aqua Madoor",
  "Unshaven Angler", "Terrorking Salmon", "7 Colored Fish",
  // Reptile
  "Alligator's Sword", "Crawling Dragon", "Sinister Serpent", "Rare Metal Dragon",
  // Insecte
  "Basic Insect", "Insect Soldiers of the Sky", "Neo Bug", "Anteatereatingant", "Kuwagata α",
  "Flying Kamakiri #1", "Girochin Kuwagata",
  // Plante
  "Evil Thorn", "Rose Lover", "Twilight Rose Knight", "Wall of Ivy", "Cactus Bouncer", "Nettles",
  // Roche
  "Big Shield Gardna", "Guardian Statue", "Stone Statue of the Aztecs", "Golem Sentry", "Sonic Bird",
  // Tonnerre
  "Electromagnetic Turtle", "Mahunder", "Pahunder", "Batteryman AA", "The Immortal of Thunder",
  // Pyro
  "Great Angus", "Darkfire Soldier #1", "Little Chimera", "Fox Fire", "Hinotama Soul",
  // Elfe (Fairy)
  "Dunames Dark Witch", "Kelbek", "Mudora", "Zolga", "Agido", "Neo-Parshath, the Sky Paladin",
  "The Agent of Judgment - Saturn", "The Agent of Force - Mars", "Shining Abyss",
  // Dinosaure
  "Kabazauls", "Two-Headed King Rex", "Black Stego", "Trakodon", "Uraby", "Crawling Dragon #2",
  // Psychique
  "Destructotron", "Telekinetic Shocker", "Mind Protector", "Reflect Bounder",
  // Attribut — support/payoff génériques
  "Inferno Reckless Summon", "The Big Cattle Drive", "Cost Down", "Burst Stream of Destruction",
  "Chthonian Alliance", "Element Magician", "Element Soldier", "Element Valkyrie",

  // ══ Vague 3 : encore plus de cartes Type/Attribut génériques ══
  // Attribut — « Spiritual Arts » (tribut d'un monstre d'un attribut) + changeur
  "Spiritual Fire Art - Kurenai", "Spiritual Water Art - Aoi", "Spiritual Earth Art - Kurogane",
  "Spiritual Wind Art - Miyabi", "Homunculus the Alchemic Being",
  // Zombie
  "Despair from the Dark", "Spirit Caller", "Regenerating Mummy", "Dragon Zombie", "Wandering Mummy",
  "Zoma the Spirit", "The Lady in Wight",
  // Dragon
  "The Dragon Dwelling in the Cave", "Baby Dragon", "Tyhone", "Cockadoodledoo",
  "Winged Dragon, Guardian of the Fortress #1", "Divine Dragon - Excelion",
  // Guerrier
  "Warrior of Zera", "Swordsman of Landstar", "Queen's Knight", "King's Knight", "Jack's Knight",
  "Silent Swordsman LV3", "Mystic Swordsman LV2",
  // Machine
  "Roboyarou", "Robolady", "X-Head Cannon", "Y-Dragon Head", "Z-Metal Tank", "Cyber-Tech Alligator",
  // Magicien
  "White Magician Pikeru", "Ebon Magician Curran", "Maha Vailo", "Dark Red Enchanter", "Hannibal Necromancer",
  // Démon
  "Lesser Fiend", "Legion the Fiend Jester", "Slate Warrior", "Earthbound Spirit", "Dark Jeroid",
  // Bête / Bête-Guerrier
  "Mystic Horseman", "Master of Oz", "Enraged Battle Ox", "Tiger Axe",
  // Bête-Ailée
  "Crimson Sunbird", "Niwatori", "Faith Bird", "Skull Red Bird", "Harpie Lady Sisters",
  // Aqua / Poisson / Serpent-de-Mer
  "Flying Fish", "Cure Mermaid", "Creeping Doom Manta", "Kairyu-Shin", "Giant Red Seasnake",
  // Insecte
  "Hercules Beetle", "Petit Moth", "Great Moth", "Perfectly Ultimate Great Moth",
  // Plante
  "Lord Poison", "Arlownay", "Darkworld Thorns", "Griggle",
  // Roche
  "Giant Soldier of Stone", "Megarock Dragon", "Golem Dragon",
  // Tonnerre
  "Kaminari Attack", "Thunder Nyan Nyan", "Wattaildragon", "Bolt Penguin",
  // Pyro
  "Fire Sorcerer", "Inferno", "Flame Dancer", "Flame Manipulator", "Solar Flare Dragon",
  // Elfe (Fairy)
  "Hysteric Fairy", "Dancing Fairy", "Shining Friendship", "Happy Lover", "Nimble Angler",
  // Dinosaure
  "Sword Arm of Dragon", "Megazowler", "Two-Headed King Rex", "Crawling Dragon #2",

  // ══ Vague 4 : Rituels + encore du Type/Attribut + génériques ══
  // ── RITUELS : magies rituelles génériques (moteur/recherche) ──
  "Advanced Ritual Art", "Preparation of Rites", "Contract with the Abyss", "Chaos Form",
  "Ritual Foregone", "Ritual Weapon", "Ritual Buster", "Dawn of the Herald",
  // ── RITUELS : magies rituelles « classiques » ──
  "Black Luster Ritual", "Black Magic Ritual", "Curse of the Masked Beast", "Contract with the Dark Master",
  "Hamburger Recipe", "Turtle Oath", "Fortress Whale's Oath", "Zera Ritual", "War-Lion Ritual",
  "Commencement Dance", "Resurrection of Chakra", "Final Ritual of the Ancients", "Earth Chant",
  "Revival of Dokurorider", "Garma Sword Oath", "Novox's Prayer",
  // ── RITUELS : monstres rituels génériques / iconiques ──
  "Relinquished", "Black Luster Soldier", "Magician of Black Chaos", "The Masked Beast",
  "Crab Turtle", "Fortress Whale", "Skull Guardian", "Zera the Mant", "Super War-Lion", "Hungry Burger",
  "Dark Master - Zorc", "Sengenjin", "Reshef the Dark Being", "Aqua Dragon", "Serpent Night Dragon",
  "Garlandolf, King of Destruction", "Ruin, Queen of Oblivion", "Demise, King of Armageddon",
  "Divine Grace - Northwemko", "Djinn Releaser of Rituals", "Djinn Presider of Rituals",
  "Djinn Prognosticator of Rituals", "Dokurorider", "Garma Sword", "Performance of Sword",
  "Cyber Angel Benten", "Cyber Angel Dakini", "Herald of Perfection",
  // ── Zombie ──
  "Vampire's Curse", "Patrician of Darkness", "Vampire Grace", "Vampire Sorcerer", "Shutendoji",
  "Doomkaiser Dragon", "Revived King Ha Des", "Il Blud",
  // ── Dragon ──
  "Kaibaman", "Lord of D.", "The Flute of Summoning Dragon", "Totem Dragon", "Exploder Dragon",
  "Horus the Black Flame Dragon LV6", "Horus the Black Flame Dragon LV8", "Divine Dragon Aquabizarre",
  // ── Guerrier ──
  "Gearfried the Swordmaster", "Time Wizard", "Reinforcements", "Gilford the Legend",
  // ── Machine ──
  "Ancient Gear Gadjiltron Dragon", "Machina Fortress", "Cyber Dragon Core", "Green Gadget",
  // ── Magicien ──
  "Endymion, the Master Magician", "Crusader of Endymion", "Magical Citadel of Endymion",
  "Dark Magician of Chaos",
  // ── Démon ──
  "Archfiend General", "Infernalqueen Archfiend", "Imprisoned Queen Archfiend", "Dark Necrofear",
  // ── Bête / Bête-Guerrier / Bête-Ailée ──
  "Big Koala", "Des Kangaroo", "Behemoth the King of All Animals", "Naturia Beast",
  // ── Aqua / Poisson / Serpent-de-Mer ──
  "Ocean Dragon Lord - Neo-Daedalus", "Deep Diver", "Suijin", "Snowman Eater",
  // ── Reptile ──
  "Evil Dragon Ananta", "Vennominaga the Deity of Poisonous Snakes", "Rare Metal Dragon",
  // ── Insecte ──
  "Insect Queen", "Metal Armored Bug", "Cross-Sword Beetle",
  // ── Plante ──
  "Queen of Thorns", "Tytannial, Princess of Camellias", "Rose Lover",
  // ── Roche ──
  "Exxod, Master of The Guard", "Sphinx Teleia", "Andro Sphinx",
  // ── Tonnerre / Pyro ──
  "Thunder Dragon", "Batteryman 9-Volt", "Volcanic Doomfire", "Blast Sphere",
  // ── Elfe (Fairy) ──
  "The Agent of Mystery - Earth", "Guardian Angel Joan", "Airknight Parshath", "Tethys, Goddess of Light",
  // ── Dinosaure / Psychique ──
  "Tyranno Infinity", "Super Conductor Tyranno", "Serene Psychic Witch",
  // ── Attribut — payoff / support supplémentaires ──
  "Suijin", "Kazejin", "Sanga of the Thunder", "Guardian of Order", "The Agent of Force - Mars",

  // ══ Vague 5 : support de consistance RITUEL + FUSIONS et leur support ══
  // ── Support RITUEL (recherche/enabler génériques) ──
  "Senju of the Thousand Hands", "Manju of the Ten Thousand Hands", "Sonic Bird",
  "Pre-Preparation of Rites", "Preparation of Rites", "Ritual Cage", "Ritual Sanctuary",
  "Dark Renewal", "Impcantation Talismandra", "Impcantation Chalislime", "Saffira, Queen of Dragons",
  // ── Support FUSION (enablers / recyclage génériques) ──
  "Polymerization", "Instant Fusion", "Metamorphosis", "Super Polymerization", "De-Fusion",
  "Fusion Gate", "Fusion Recovery", "Fusion Sage", "King of the Swamp", "Fusion Recycling Plant",
  "Power Bond", "Dragon's Mirror", "Future Fusion", "Chimeratech Fortress Dragon",
  // ── Monstres FUSION génériques / iconiques ──
  "Thousand-Eyes Restrict", "Cyber Saurus", "Darkfire Dragon", "Flower Wolf", "Musician King",
  "Reaper on the Nightmare", "Ryu Senshi", "Fiend Skull Dragon", "Karbonala Warrior",
  "Giltia the D. Knight", "Flame Swordsman", "Gaia the Dragon Champion", "Black Skull Dragon",
  "Cyber End Dragon", "Cyber Twin Dragon", "Five-Headed Dragon", "First of the Dragons",
  "Thousand Dragon", "Meteor Black Dragon", "Great Mammoth of Goldfine", "Master of Oz",
  "Ryu Kokki", "Roaring Ocean Snake", "Sea Serpent Warrior of Darkness", "Elemental HERO Flame Wingman",

  // ══ Vague 6 : support Extra Deck (Xyz/Synchro/Fusion) + fusions + rituels ══
  // ── Support XYZ ──
  "Rank-Up-Magic Argent Chaos Force", "Rank-Up-Magic Limited Barian's Force", "Rank-Up-Magic Numeron Force",
  "Xyz Reborn", "Xyz Unit", "Overlay Regen", "Xyz Territory", "Wonder Xyz",
  // ── Support SYNCHRO ──
  "Urgent Tuning", "De-Synchro", "Tuning", "Synchro Boost", "Powerful Rebirth", "Level Retuner",
  // ── Support FUSION supplémentaire ──
  "Fusion Conscription", "Fusion Reserve", "Cyclone Blade"  ,
  // ── Support RITUEL supplémentaire ──
  "Fulfillment of the Contract", "White Dragon Ritual", "Fiend's Mirror", "Shinato's Ark",
  "Machine Angel Ritual", "Super Soldier Ritual", "Ritual of Destruction",
  // ── Monstres FUSION (batch) ──
  "Dragoness the Wicked Knight", "Empress Judge", "Rose Spectre of Dunn", "Bracchio-raidus",
  "Dark Balter the Terrible", "Dark Blade the Dragon Knight", "Mavelus", "Rabidragon",
  "Charubin the Fire Knight", "Fusionist", "Marine Beast", "Kaiser Glider",
  "Cyber Ogre 2", "Punished Eagle", "Dark Flare Knight", "Reaper on the Nightmare",
  // ── Monstres RITUEL (batch) ──
  "Paladin of White Dragon", "Paladin of Dark Dragon", "Cyber Angel Idaten", "Cyber Angel Natasha",
  "Cyber Angel Izana", "Cyber Angel Vrash", "Shinato, King of a Higher Plane", "Ruin, Angel of Oblivion",
  "Demise, Agent of Armageddon",
];
