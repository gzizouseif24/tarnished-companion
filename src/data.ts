import type {Boss,Item,Quest} from './types';
export const bosses:Boss[]=[
{id:'margit-stormveil',name:'Margit, the Fell Omen',region:'Limgrave',location:'Stormhill',kind:'Legacy Dungeon',dlc:false,reward:'Talisman Pouch',runes:12000,note:'Guards the approach to Stormveil Castle.'},
{id:'godrick',name:'Godrick the Grafted',region:'Limgrave',location:'Stormveil Castle',kind:'Shardbearer',dlc:false,reward:"Godrick's Great Rune · Remembrance",runes:20000,note:'A remembrance-bearing demigod.'},
{id:'red-wolf',name:'Red Wolf of Radagon',region:'Liurnia',location:'Academy of Raya Lucaria',kind:'Legacy Dungeon',dlc:false,reward:'Memory Stone',runes:14000,note:'Found in the Debate Parlor.'},
{id:'rennala',name:'Rennala, Queen of the Full Moon',region:'Liurnia',location:'Grand Library',kind:'Shardbearer',dlc:false,reward:'Great Rune of the Unborn · Remembrance',runes:40000,note:'Unlocks character rebirth.'},
{id:'radahn',name:'Starscourge Radahn',region:'Caelid',location:'Wailing Dunes',kind:'Shardbearer',dlc:false,reward:'Radahn’s Great Rune · Remembrance',runes:70000,note:'Available during the Radahn Festival.'},
{id:'morgott',name:'Morgott, the Omen King',region:'Altus Plateau',location:'Leyndell, Royal Capital',kind:'Shardbearer',dlc:false,reward:'Morgott’s Great Rune · Remembrance',runes:90000,note:'Required for progression beyond the capital.'},
{id:'messmer',name:'Messmer the Impaler',region:'Scadu Altus',location:'Shadow Keep',kind:'Remembrance',dlc:true,reward:'Remembrance of the Impaler',runes:400000,note:'Major Shadow of the Erdtree encounter.'},
{id:'rellana',name:'Rellana, Twin Moon Knight',region:'Gravesite Plain',location:'Castle Ensis',kind:'Remembrance',dlc:true,reward:'Remembrance of the Twin Moon Knight',runes:240000,note:'Guards the route into Scadu Altus.'},
{id:'divine-beast',name:'Divine Beast Dancing Lion',region:'Gravesite Plain',location:'Belurat, Tower Settlement',kind:'Remembrance',dlc:true,reward:'Remembrance of the Dancing Lion',runes:120000,note:'Major Belurat encounter.'}
];
export const quests:Quest[]=[
{id:'ranni',name:'Age of Stars',npc:'Ranni the Witch',region:'Liurnia',dlc:false,warning:'Progress includes major underground areas.',steps:['Meet Ranni at Ranni’s Rise','Speak with her companions','Defeat Starscourge Radahn','Recover the Fingerslayer Blade','Follow the path beneath the Ainsel River']},
{id:'millicent',name:'Unalloyed Gold',npc:'Millicent',region:'Caelid',dlc:false,warning:'A late choice changes the final reward.',steps:['Speak with Gowry','Recover the Unalloyed Gold Needle','Aid Millicent at the Church of the Plague','Find Millicent in Altus Plateau','Follow her journey to the Haligtree']},
{id:'ansbach',name:'The Pureblood Knight',npc:'Sir Ansbach',region:'Gravesite Plain',dlc:true,warning:'Shadow Keep decisions affect later availability.',steps:['Meet Ansbach at Main Gate Cross','Learn more about the crosses','Find Ansbach in Shadow Keep','Deliver the Secret Rite Scroll','Choose how to resolve his conflict']}
];
export const items:Item[]=[
{id:'claymore',name:'Claymore',category:'Weapons',region:'Weeping Peninsula',dlc:false,description:'A versatile greatsword found in Castle Morne.'},
{id:'moonveil',name:'Moonveil',category:'Weapons',region:'Caelid',dlc:false,description:'A magic katana recovered from Gael Tunnel.'},
{id:'green-turtle',name:'Green Turtle Talisman',category:'Talismans',region:'Limgrave',dlc:false,description:'Raises stamina recovery speed.'},
{id:'mimic-tear',name:'Mimic Tear Ashes',category:'Spirit Ashes',region:'Nokron',dlc:false,description:'Summons a mimic spirit using HP.'},
{id:'carian-slicer',name:'Carian Slicer',category:'Sorceries',region:'Limgrave',dlc:false,description:'Conjures a swift magical sword.'},
{id:'wing-stance',name:'Ash of War: Wing Stance',category:'Ashes of War',region:'Gravesite Plain',dlc:true,description:'Assume a calm stance before a decisive attack.'},
{id:'two-headed-turtle',name:'Two-Headed Turtle Talisman',category:'Talismans',region:'Gravesite Plain',dlc:true,description:'Greatly raises stamina recovery speed.'},
{id:'scadutree-fragment',name:'Scadutree Fragment',category:'Upgrade Materials',region:'Realm of Shadow',dlc:true,description:'Bolsters Scadutree Blessing at a Site of Grace.'}
];
export const regions=['All regions','Limgrave','Liurnia','Caelid','Altus Plateau','Gravesite Plain','Scadu Altus'];
