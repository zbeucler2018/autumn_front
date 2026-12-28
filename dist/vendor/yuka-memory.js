/*
 * Yuka 0.7.8 MemorySystem/MemoryRecord, adapted for the plain Autumn Front entity shape.
 * Upstream: https://github.com/Mugen87/yuka
 * Revision audited for this release: 10591304811222d6856020d5de129b39ef43b58d
 * MIT license; see YUKA-LICENSE. The adapter intentionally vendors only these two
 * engine-neutral memory classes and does not bring in Yuka navigation or steering.
 */
(function(root){
 'use strict';
 class MemoryRecord{
  constructor(entity=null){this.entity=entity;this.timeBecameVisible=-Infinity;this.timeLastSensed=-Infinity;this.lastSensedPosition={x:0,y:0,z:0};this.visible=false;}
 }
 class MemorySystem{
  constructor(owner=null){this.owner=owner;this.records=[];this.recordsMap=new Map();this.memorySpan=1;}
  getRecord(entity){return this.recordsMap.get(entity)}
  createRecord(entity){const record=new MemoryRecord(entity);this.records.push(record);this.recordsMap.set(entity,record);return this}
  deleteRecord(entity){const record=this.getRecord(entity),index=this.records.indexOf(record);if(index>=0)this.records.splice(index,1);this.recordsMap.delete(entity);return this}
  clear(){this.records.length=0;this.recordsMap.clear();return this}
  getValidMemoryRecords(currentTime,result=[]){result.length=0;for(const record of this.records)if(currentTime-record.timeLastSensed<=this.memorySpan)result.push(record);return result}
 }
 root.AFYukaMemory={MemoryRecord,MemorySystem,revision:'10591304811222d6856020d5de129b39ef43b58d'};
})(globalThis);
