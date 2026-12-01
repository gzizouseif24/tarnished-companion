export type BossStatus='unseen'|'encountered'|'defeated'|'skipped';
export type Boss={id:string;name:string;region:string;location:string;kind:string;dlc:boolean;reward:string;runes?:number;note:string};
export type QuestStatus='not-started'|'available'|'in-progress'|'blocked'|'completed'|'failed'|'skipped';
export type Quest={id:string;name:string;npc:string;region:string;dlc:boolean;warning?:string;steps:string[]};
export type Item={id:string;name:string;category:string;region:string;dlc:boolean;description:string};
export type Profile={id:string;name:string;character:string;className:string;level:number;journey:number;createdAt:string;bosses:Record<string,BossStatus>;quests:Record<string,{status:QuestStatus;steps:boolean[]}>;items:Record<string,boolean>;notes:string;deaths:number;stats:{vigor:number;mind:number;endurance:number;strength:number;dexterity:number;intelligence:number;faith:number;arcane:number};equipmentWeight:number;maxEquipLoad:number};
