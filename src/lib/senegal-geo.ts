export interface SenegalPlace {
  id: string;
  region: string;
  arrondissement: string; // Département / Arrondissement
  commune: string;        // Commune / Ville
  quartier: string;       // Quartier / Localité
  lat: number;
  lng: number;
}

export interface SenegalRegionNode {
  name: string;
  lat: number;
  lng: number;
  arrondissements: {
    name: string;
    communes: {
      name: string;
      lat: number;
      lng: number;
      quartiers: { name: string; lat: number; lng: number }[];
    }[];
  }[];
}

export const SENEGAL_HIERARCHY: SenegalRegionNode[] = [
  {
    name: "Dakar",
    lat: 14.6928,
    lng: -17.4467,
    arrondissements: [
      {
        name: "Dakar-Plateau",
        communes: [
          {
            name: "Dakar-Plateau",
            lat: 14.6708,
            lng: -17.4381,
            quartiers: [
              { name: "Plateau Centre", lat: 14.6708, lng: -17.4381 },
              { name: "Sandaga", lat: 14.6736, lng: -17.4395 },
              { name: "Kermel", lat: 14.6689, lng: -17.4328 },
              { name: "Rebeuss", lat: 14.6752, lng: -17.4438 },
              { name: "Place de l'Indépendance", lat: 14.6697, lng: -17.4316 },
            ],
          },
          {
            name: "Médina",
            lat: 14.6822,
            lng: -17.4488,
            quartiers: [
              { name: "Médina Centre", lat: 14.6822, lng: -17.4488 },
              { name: "Tilène", lat: 14.6815, lng: -17.4462 },
              { name: "Gibraltar", lat: 14.6861, lng: -17.4445 },
              { name: "Centenaire", lat: 14.6845, lng: -17.4422 },
            ],
          },
          {
            name: "Fass - Gueule Tapée - Colobane",
            lat: 14.6939,
            lng: -17.4525,
            quartiers: [
              { name: "Fass", lat: 14.6939, lng: -17.4525 },
              { name: "Gueule Tapée", lat: 14.6872, lng: -17.4562 },
              { name: "Colobane", lat: 14.6968, lng: -17.4472 },
            ],
          },
          {
            name: "Fann - Point E - Amitié",
            lat: 14.6975,
            lng: -17.4622,
            quartiers: [
              { name: "Point E", lat: 14.6989, lng: -17.4597 },
              { name: "Fann Résidence", lat: 14.6915, lng: -17.4682 },
              { name: "Fann Hock", lat: 14.6838, lng: -17.4631 },
              { name: "Amitié 1, 2 & 3", lat: 14.7042, lng: -17.4591 },
            ],
          },
          {
            name: "Gorée",
            lat: 14.667,
            lng: -17.3983,
            quartiers: [{ name: "Île de Gorée", lat: 14.667, lng: -17.3983 }],
          },
        ],
      },
      {
        name: "Almadies",
        communes: [
          {
            name: "Ngor - Almadies",
            lat: 14.7456,
            lng: -17.5138,
            quartiers: [
              { name: "Almadies", lat: 14.7456, lng: -17.5138 },
              { name: "Ngor Village", lat: 14.7501, lng: -17.5149 },
              { name: "Virage", lat: 14.7524, lng: -17.4981 },
              { name: "Route des Almadies", lat: 14.7441, lng: -17.5092 },
            ],
          },
          {
            name: "Ouakam",
            lat: 14.7244,
            lng: -17.4911,
            quartiers: [
              { name: "Ouakam Centre", lat: 14.7244, lng: -17.4911 },
              { name: "Mamelles", lat: 14.7262, lng: -17.5015 },
              { name: "Cité Comico", lat: 14.7289, lng: -17.4865 },
              { name: "Cité Avion", lat: 14.7311, lng: -17.4922 },
            ],
          },
          {
            name: "Yoff",
            lat: 14.7564,
            lng: -17.4769,
            quartiers: [
              { name: "Yoff Village", lat: 14.7564, lng: -17.4769 },
              { name: "Yoff BCEAO", lat: 14.7575, lng: -17.4658 },
              { name: "Nord Foire", lat: 14.7485, lng: -17.4705 },
              { name: "Ouest Foire", lat: 14.7438, lng: -17.4762 },
              { name: "Cité Biagui", lat: 14.7532, lng: -17.4754 },
            ],
          },
          {
            name: "Mermoz - Sacré-Cœur",
            lat: 14.7167,
            lng: -17.4689,
            quartiers: [
              { name: "Mermoz", lat: 14.7152, lng: -17.4741 },
              { name: "Sacré-Cœur 1, 2 & 3", lat: 14.7185, lng: -17.4671 },
              { name: "Cité Keur Gorgui", lat: 14.7131, lng: -17.4648 },
              { name: "VDN", lat: 14.7202, lng: -17.4712 },
            ],
          },
        ],
      },
      {
        name: "Grand Dakar",
        communes: [
          {
            name: "Grand Dakar",
            lat: 14.7069,
            lng: -17.4561,
            quartiers: [
              { name: "Grand Dakar Centre", lat: 14.7069, lng: -17.4561 },
              { name: "Zone A & B", lat: 14.7018, lng: -17.4555 },
              { name: "Niary Tally", lat: 14.7082, lng: -17.4508 },
            ],
          },
          {
            name: "Sicap - Liberté",
            lat: 14.7212,
            lng: -17.4608,
            quartiers: [
              { name: "Liberté 1, 2 & 3", lat: 14.7118, lng: -17.4591 },
              { name: "Liberté 4 & 5", lat: 14.7178, lng: -17.4588 },
              { name: "Liberté 6", lat: 14.7251, lng: -17.4608 },
              { name: "Sicap Baobab", lat: 14.7111, lng: -17.4645 },
              { name: "Sicap Karack", lat: 14.7072, lng: -17.4622 },
            ],
          },
          {
            name: "Dieuppeul - Derklé",
            lat: 14.7215,
            lng: -17.4545,
            quartiers: [
              { name: "Dieuppeul", lat: 14.7205, lng: -17.4562 },
              { name: "Derklé", lat: 14.7235, lng: -17.4525 },
              { name: "Castors", lat: 14.7165, lng: -17.4488 },
            ],
          },
          {
            name: "Hann Bel-Air",
            lat: 14.7267,
            lng: -17.4281,
            quartiers: [
              { name: "Hann Bel-Air", lat: 14.7267, lng: -17.4281 },
              { name: "Hann Maristes", lat: 14.7392, lng: -17.4342 },
              { name: "Hann Marina", lat: 14.7292, lng: -17.4258 },
              { name: "Yarakh", lat: 14.7225, lng: -17.4345 },
            ],
          },
          {
            name: "HLM & Biscuiterie",
            lat: 14.7115,
            lng: -17.4445,
            quartiers: [
              { name: "HLM 1 à 6", lat: 14.7115, lng: -17.4445 },
              { name: "HLM Grand Yoff", lat: 14.7295, lng: -17.4485 },
              { name: "Biscuiterie", lat: 14.7135, lng: -17.4518 },
            ],
          },
        ],
      },
      {
        name: "Parcelles Assainies",
        communes: [
          {
            name: "Parcelles Assainies",
            lat: 14.7647,
            lng: -17.4436,
            quartiers: [
              { name: "Unités 1 à 13", lat: 14.7631, lng: -17.4422 },
              { name: "Unités 14 à 26", lat: 14.7678, lng: -17.4465 },
              { name: "Case Bi", lat: 14.7612, lng: -17.4398 },
            ],
          },
          {
            name: "Grand Yoff",
            lat: 14.7368,
            lng: -17.4524,
            quartiers: [
              { name: "Grand Yoff Centre", lat: 14.7368, lng: -17.4524 },
              { name: "Arafat", lat: 14.7398, lng: -17.4555 },
              { name: "Scat Urbam", lat: 14.7355, lng: -17.4595 },
              { name: "Khar Yalla", lat: 14.7315, lng: -17.4551 },
            ],
          },
          {
            name: "Patte d'Oie & Cambérène",
            lat: 14.7495,
            lng: -17.4432,
            quartiers: [
              { name: "Patte d'Oie Builders", lat: 14.7485, lng: -17.4462 },
              { name: "Cambérène", lat: 14.7675, lng: -17.4251 },
              { name: "Cité Soprim", lat: 14.7545, lng: -17.4408 },
            ],
          },
        ],
      },
      {
        name: "Pikine (Dagoudane, Niayes & Thiaroye)",
        communes: [
          {
            name: "Pikine",
            lat: 14.7549,
            lng: -17.3907,
            quartiers: [
              { name: "Pikine Centre / Icotaf", lat: 14.7549, lng: -17.3907 },
              { name: "Pikine Ouest", lat: 14.7565, lng: -17.4025 },
              { name: "Pikine Est", lat: 14.7532, lng: -17.3842 },
              { name: "Pikine Nord", lat: 14.7635, lng: -17.3951 },
              { name: "Guinaw Rails Nord & Sud", lat: 14.7512, lng: -17.3965 },
            ],
          },
          {
            name: "Thiaroye & Mbao",
            lat: 14.7458,
            lng: -17.3625,
            quartiers: [
              { name: "Thiaroye Gare", lat: 14.7518, lng: -17.3725 },
              { name: "Thiaroye Sur Mer", lat: 14.7412, lng: -17.3755 },
              { name: "Tivaouane Diacksao", lat: 14.7605, lng: -17.3712 },
              { name: "Diamaguène Sicap Mbao", lat: 14.7495, lng: -17.3502 },
              { name: "Zac Mbao", lat: 14.7425, lng: -17.3265 },
              { name: "Grand Mbao", lat: 14.7335, lng: -17.3215 },
            ],
          },
        ],
      },
      {
        name: "Guédiawaye",
        communes: [
          {
            name: "Guédiawaye",
            lat: 14.7761,
            lng: -17.3958,
            quartiers: [
              { name: "Golf Sud", lat: 14.7712, lng: -17.4105 },
              { name: "Sam Notaire", lat: 14.7761, lng: -17.3958 },
              { name: "Wakhinane Nimzatt", lat: 14.7805, lng: -17.3812 },
              { name: "Médina Gounass", lat: 14.7725, lng: -17.3885 },
              { name: "Ndiarème Limamoulaye", lat: 14.7792, lng: -17.3915 },
            ],
          },
        ],
      },
      {
        name: "Keur Massar",
        communes: [
          {
            name: "Keur Massar & Yeumbeul",
            lat: 14.7828,
            lng: -17.3119,
            quartiers: [
              { name: "Keur Massar Nord & Sud", lat: 14.7828, lng: -17.3119 },
              { name: "Yeumbeul Nord & Sud", lat: 14.7765, lng: -17.3562 },
              { name: "Malika", lat: 14.7935, lng: -17.3385 },
              { name: "Jaxaay - Parcelles", lat: 14.7695, lng: -17.3025 },
              { name: "Cité Ainoumady", lat: 14.7802, lng: -17.3185 },
            ],
          },
        ],
      },
      {
        name: "Rufisque & Sangalkam",
        communes: [
          {
            name: "Rufisque",
            lat: 14.7167,
            lng: -17.2667,
            quartiers: [
              { name: "Rufisque Centre / Est", lat: 14.7167, lng: -17.2667 },
              { name: "Rufisque Nord", lat: 14.7255, lng: -17.2695 },
              { name: "Rufisque Ouest", lat: 14.7192, lng: -17.2785 },
              { name: "Bargny", lat: 14.6962, lng: -17.2292 },
            ],
          },
          {
            name: "Diamniadio, Sangalkam & Sébikotane",
            lat: 14.7215,
            lng: -17.1852,
            quartiers: [
              { name: "Diamniadio Pôle Urbain", lat: 14.7215, lng: -17.1852 },
              { name: "Sébikotane", lat: 14.7458, lng: -17.1362 },
              { name: "Sangalkam", lat: 14.7812, lng: -17.2285 },
              { name: "Bambilor", lat: 14.7895, lng: -17.2115 },
              { name: "Lac Rose / Niaga", lat: 14.8385, lng: -17.2345 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Thiès",
    lat: 14.7886,
    lng: -16.926,
    arrondissements: [
      {
        name: "Département de Thiès",
        communes: [
          {
            name: "Thiès Ville",
            lat: 14.7886,
            lng: -16.926,
            quartiers: [
              { name: "Thiès Centre / Escale", lat: 14.7886, lng: -16.926 },
              { name: "Thiès Nord (Cité Lamy / Grand Standing)", lat: 14.8012, lng: -16.9295 },
              { name: "Thiès Est (Hersent / Silmang)", lat: 14.7845, lng: -16.9125 },
              { name: "Thiès Ouest (Randoulène / Mbour 1-4)", lat: 14.7815, lng: -16.9412 },
              { name: "Keur Cheikh / Som", lat: 14.7955, lng: -16.9185 },
            ],
          },
          {
            name: "Pout & Khombole",
            lat: 14.7712,
            lng: -17.0615,
            quartiers: [
              { name: "Pout", lat: 14.7712, lng: -17.0615 },
              { name: "Khombole", lat: 14.7668, lng: -16.7015 },
              { name: "Cayar", lat: 14.9185, lng: -17.1195 },
            ],
          },
        ],
      },
      {
        name: "Département de Mbour (Petite-Côte)",
        communes: [
          {
            name: "Mbour & Saly",
            lat: 14.4167,
            lng: -16.9667,
            quartiers: [
              { name: "Mbour Centre / Escale", lat: 14.4167, lng: -16.9667 },
              { name: "Saly Portudal", lat: 14.4425, lng: -17.0012 },
              { name: "Ngaparou", lat: 14.4675, lng: -17.0645 },
              { name: "Somone", lat: 14.4875, lng: -17.0815 },
              { name: "Malicounda", lat: 14.4485, lng: -16.9425 },
              { name: "Nguékhokh", lat: 14.5135, lng: -17.0045 },
            ],
          },
          {
            name: "Joal-Fadiouth & Popenguine",
            lat: 14.1667,
            lng: -16.8333,
            quartiers: [
              { name: "Joal-Fadiouth", lat: 14.1667, lng: -16.8333 },
              { name: "Popenguine / Ndayane", lat: 14.5545, lng: -17.1125 },
              { name: "Thiadiaye", lat: 14.4185, lng: -16.7012 },
            ],
          },
        ],
      },
      {
        name: "Département de Tivaouane",
        communes: [
          {
            name: "Tivaouane & Mékhé",
            lat: 14.95,
            lng: -16.8167,
            quartiers: [
              { name: "Tivaouane Centre", lat: 14.95, lng: -16.8167 },
              { name: "Mékhé", lat: 15.1095, lng: -16.6225 },
              { name: "Pire Goureye", lat: 15.0125, lng: -16.7125 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Diourbel",
    lat: 14.655,
    lng: -16.2314,
    arrondissements: [
      {
        name: "Département de Mbacké (Touba)",
        communes: [
          {
            name: "Touba Mosquée",
            lat: 14.85,
            lng: -15.8833,
            quartiers: [
              { name: "Touba Centre / Grande Mosquée", lat: 14.85, lng: -15.8833 },
              { name: "Darou Khoudoss", lat: 14.8645, lng: -15.8915 },
              { name: "Ndamatou", lat: 14.8355, lng: -15.9012 },
              { name: "Guédé / Ocasse", lat: 14.8585, lng: -15.8695 },
              { name: "Mbacké Ville", lat: 14.7915, lng: -15.9105 },
            ],
          },
        ],
      },
      {
        name: "Département de Diourbel & Bambey",
        communes: [
          {
            name: "Diourbel",
            lat: 14.655,
            lng: -16.2314,
            quartiers: [
              { name: "Diourbel Centre / Escale", lat: 14.655, lng: -16.2314 },
              { name: "Keur Goumack", lat: 14.6612, lng: -16.2255 },
              { name: "Médinatoul", lat: 14.6485, lng: -16.2385 },
            ],
          },
          {
            name: "Bambey",
            lat: 14.7,
            lng: -16.45,
            quartiers: [
              { name: "Bambey Centre", lat: 14.7, lng: -16.45 },
              { name: "Ngoye", lat: 14.635, lng: -16.415 },
              { name: "Baba Garage", lat: 14.825, lng: -16.512 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Saint-Louis",
    lat: 16.0179,
    lng: -16.4896,
    arrondissements: [
      {
        name: "Département de Saint-Louis",
        communes: [
          {
            name: "Saint-Louis Ville",
            lat: 16.0179,
            lng: -16.4896,
            quartiers: [
              { name: "Île Saint-Louis (Ndar)", lat: 16.0245, lng: -16.5045 },
              { name: "Sor / Léona", lat: 16.0179, lng: -16.4896 },
              { name: "Guet Ndar", lat: 16.0232, lng: -16.5112 },
              { name: "Hydrobase", lat: 15.9865, lng: -16.5115 },
              { name: "Pikine Saint-Louis", lat: 16.0315, lng: -16.4755 },
              { name: "Sanar (UGB)", lat: 16.0615, lng: -16.4255 },
            ],
          },
        ],
      },
      {
        name: "Départements de Dagana & Podor",
        communes: [
          {
            name: "Richard-Toll & Dagana",
            lat: 16.4625,
            lng: -15.7008,
            quartiers: [
              { name: "Richard-Toll", lat: 16.4625, lng: -15.7008 },
              { name: "Dagana", lat: 16.5167, lng: -15.5 },
              { name: "Rosso Sénégal", lat: 16.5025, lng: -15.8055 },
              { name: "Ross Béthio", lat: 16.2667, lng: -16.1333 },
            ],
          },
          {
            name: "Podor & Ndioum",
            lat: 16.6525,
            lng: -14.9585,
            quartiers: [
              { name: "Podor", lat: 16.6525, lng: -14.9585 },
              { name: "Ndioum", lat: 16.5125, lng: -14.6485 },
              { name: "Aéré Lao", lat: 16.395, lng: -14.315 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Kaolack",
    lat: 14.152,
    lng: -16.0726,
    arrondissements: [
      {
        name: "Département de Kaolack",
        communes: [
          {
            name: "Kaolack Ville",
            lat: 14.152,
            lng: -16.0726,
            quartiers: [
              { name: "Kaolack Centre / Escale", lat: 14.152, lng: -16.0726 },
              { name: "Médina Baye", lat: 14.1425, lng: -16.0595 },
              { name: "Kasnack", lat: 14.1585, lng: -16.0812 },
              { name: "Bongré / Léona", lat: 14.1615, lng: -16.0685 },
              { name: "Kahone", lat: 14.1512, lng: -16.0315 },
            ],
          },
        ],
      },
      {
        name: "Départements de Guinguinéo & Nioro du Rip",
        communes: [
          {
            name: "Guinguinéo & Nioro du Rip",
            lat: 13.75,
            lng: -15.8,
            quartiers: [
              { name: "Nioro du Rip", lat: 13.75, lng: -15.8 },
              { name: "Guinguinéo", lat: 14.2667, lng: -15.95 },
              { name: "Ndoffane", lat: 13.9167, lng: -15.9333 },
              { name: "Keur Madiabel", lat: 13.85, lng: -16.05 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Ziguinchor",
    lat: 12.5681,
    lng: -16.2719,
    arrondissements: [
      {
        name: "Département de Ziguinchor",
        communes: [
          {
            name: "Ziguinchor Ville",
            lat: 12.5681,
            lng: -16.2719,
            quartiers: [
              { name: "Ziguinchor Escale / Centre", lat: 12.5681, lng: -16.2719 },
              { name: "Boucotte", lat: 12.5612, lng: -16.2755 },
              { name: "Lyndiane / Kandé", lat: 12.5545, lng: -16.2625 },
              { name: "Néma / Tilène", lat: 12.5725, lng: -16.2835 },
            ],
          },
        ],
      },
      {
        name: "Départements de Bignona & Oussouye",
        communes: [
          {
            name: "Bignona & Kafountine",
            lat: 12.8103,
            lng: -16.2264,
            quartiers: [
              { name: "Bignona", lat: 12.8103, lng: -16.2264 },
              { name: "Kafountine", lat: 12.9333, lng: -16.75 },
              { name: "Diouloulou", lat: 13.0667, lng: -16.6 },
              { name: "Thionck-Essyl", lat: 12.7833, lng: -16.5167 },
            ],
          },
          {
            name: "Oussouye & Cap Skirring",
            lat: 12.485,
            lng: -16.5469,
            quartiers: [
              { name: "Oussouye", lat: 12.485, lng: -16.5469 },
              { name: "Cap Skirring", lat: 12.3917, lng: -16.7444 },
              { name: "Kabrousse", lat: 12.35, lng: -16.7167 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Fatick",
    lat: 14.339,
    lng: -16.4111,
    arrondissements: [
      {
        name: "Départements de Fatick, Foundiougne & Gossas",
        communes: [
          {
            name: "Fatick & Sine",
            lat: 14.339,
            lng: -16.4111,
            quartiers: [
              { name: "Fatick Centre", lat: 14.339, lng: -16.4111 },
              { name: "Niakhar", lat: 14.4833, lng: -16.4 },
              { name: "Diofior", lat: 14.1833, lng: -16.6667 },
              { name: "Fimela / Ndangane", lat: 14.1333, lng: -16.6833 },
              { name: "Palmarin", lat: 14.0167, lng: -16.7667 },
            ],
          },
          {
            name: "Foundiougne, Sokone & Gossas",
            lat: 14.1333,
            lng: -16.4667,
            quartiers: [
              { name: "Foundiougne", lat: 14.1333, lng: -16.4667 },
              { name: "Sokone", lat: 13.8833, lng: -16.3667 },
              { name: "Toubacouta", lat: 13.7833, lng: -16.4833 },
              { name: "Karang Poste", lat: 13.6, lng: -16.4167 },
              { name: "Gossas", lat: 14.4833, lng: -16.0667 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Louga",
    lat: 15.6144,
    lng: -16.2286,
    arrondissements: [
      {
        name: "Départements de Louga, Kébémer & Linguère",
        communes: [
          {
            name: "Louga & Kébémer",
            lat: 15.6144,
            lng: -16.2286,
            quartiers: [
              { name: "Louga Centre / Artillerie", lat: 15.6144, lng: -16.2286 },
              { name: "Santhiaba / Keur Serigne Louga", lat: 15.622, lng: -16.219 },
              { name: "Kébémer", lat: 15.3667, lng: -16.45 },
              { name: "Lompoul", lat: 15.4333, lng: -16.7 },
            ],
          },
          {
            name: "Linguère & Dahra Djoloff",
            lat: 15.3953,
            lng: -15.1193,
            quartiers: [
              { name: "Linguère", lat: 15.3953, lng: -15.1193 },
              { name: "Dahra Djoloff", lat: 15.3483, lng: -15.4794 },
              { name: "Barkédji", lat: 15.2833, lng: -14.8667 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Tambacounda",
    lat: 13.7707,
    lng: -13.6673,
    arrondissements: [
      {
        name: "Départements de Tambacounda, Bakel, Goudiry & Koumpentoum",
        communes: [
          {
            name: "Tambacounda",
            lat: 13.7707,
            lng: -13.6673,
            quartiers: [
              { name: "Tambacounda Centre / Dépôt", lat: 13.7707, lng: -13.6673 },
              { name: "Gourel Diadié / Quinzambougou", lat: 13.7785, lng: -13.6585 },
              { name: "Koumpentoum", lat: 13.9833, lng: -14.5667 },
            ],
          },
          {
            name: "Bakel, Kidira & Goudiry",
            lat: 14.9,
            lng: -12.45,
            quartiers: [
              { name: "Bakel", lat: 14.9, lng: -12.45 },
              { name: "Kidira", lat: 14.4564, lng: -12.2133 },
              { name: "Goudiry", lat: 14.1833, lng: -12.7167 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Kolda",
    lat: 12.8833,
    lng: -14.95,
    arrondissements: [
      {
        name: "Départements de Kolda, Vélingara & Médina Yoro Foulah",
        communes: [
          {
            name: "Kolda",
            lat: 12.8833,
            lng: -14.95,
            quartiers: [
              { name: "Kolda Escale / Sikilo", lat: 12.8833, lng: -14.95 },
              { name: "Doumassou / Gadapara", lat: 12.891, lng: -14.941 },
              { name: "Vélingara", lat: 13.15, lng: -14.1167 },
              { name: "Diaobé-Kabendou", lat: 13.0667, lng: -14.2333 },
              { name: "Médina Yoro Foulah", lat: 13.295, lng: -14.72 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Matam",
    lat: 15.6559,
    lng: -13.2554,
    arrondissements: [
      {
        name: "Départements de Matam, Kanel & Ranérou",
        communes: [
          {
            name: "Matam & Ourossogui",
            lat: 15.6559,
            lng: -13.2554,
            quartiers: [
              { name: "Matam Centre", lat: 15.6559, lng: -13.2554 },
              { name: "Ourossogui", lat: 15.6059, lng: -13.3219 },
              { name: "Thilogne", lat: 15.9, lng: -13.6333 },
              { name: "Kanel", lat: 15.4917, lng: -13.1761 },
              { name: "Ranérou", lat: 15.3, lng: -13.9667 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Kaffrine",
    lat: 14.1059,
    lng: -15.5508,
    arrondissements: [
      {
        name: "Départements de Kaffrine, Birkelane, Koungheul & Malem-Hodar",
        communes: [
          {
            name: "Kaffrine & Koungheul",
            lat: 14.1059,
            lng: -15.5508,
            quartiers: [
              { name: "Kaffrine Centre", lat: 14.1059, lng: -15.5508 },
              { name: "Birkelane", lat: 14.1333, lng: -15.75 },
              { name: "Koungheul", lat: 13.9833, lng: -14.8 },
              { name: "Malem-Hodar", lat: 14.0833, lng: -15.3 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Sédhiou",
    lat: 12.7081,
    lng: -15.5569,
    arrondissements: [
      {
        name: "Départements de Sédhiou, Bounkiling & Goudomp",
        communes: [
          {
            name: "Sédhiou, Bounkiling & Goudomp",
            lat: 12.7081,
            lng: -15.5569,
            quartiers: [
              { name: "Sédhiou Centre", lat: 12.7081, lng: -15.5569 },
              { name: "Marsassoum", lat: 12.8275, lng: -15.9805 },
              { name: "Bounkiling", lat: 13.0333, lng: -15.7 },
              { name: "Goudomp", lat: 12.5778, lng: -15.8722 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Kédougou",
    lat: 12.5605,
    lng: -12.1747,
    arrondissements: [
      {
        name: "Départements de Kédougou, Salémata & Saraya",
        communes: [
          {
            name: "Kédougou, Salémata & Saraya",
            lat: 12.5605,
            lng: -12.1747,
            quartiers: [
              { name: "Kédougou Centre", lat: 12.5605, lng: -12.1747 },
              { name: "Salémata", lat: 12.6333, lng: -12.8167 },
              { name: "Saraya", lat: 12.8333, lng: -11.75 },
              { name: "Sabodala", lat: 13.1833, lng: -12.1167 },
            ],
          },
        ],
      },
    ],
  },
];

// Flat list helper for selects & lookups across all 14 regions
export const ALL_SENEGAL_PLACES: SenegalPlace[] = SENEGAL_HIERARCHY.flatMap((reg) =>
  reg.arrondissements.flatMap((arr) =>
    arr.communes.flatMap((com) =>
      com.quartiers.map((q) => ({
        id: `${reg.name}-${com.name}-${q.name}`
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-"),
        region: reg.name,
        arrondissement: arr.name,
        commune: com.name,
        quartier: q.name,
        lat: q.lat,
        lng: q.lng,
      }))
    )
  )
);

export const ALL_REGIONS = SENEGAL_HIERARCHY.map((r) => r.name);
