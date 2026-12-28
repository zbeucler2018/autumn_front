/* Authored vehicle seat anchors. Local offsets are measured from each vehicle
 * root and transformed by the complete vehicle attitude, including suspension
 * pitch and roll. */
(function(root){
  'use strict';
  const anchors={
    jeep:{
      driver:{position:[-.35,.90,.20],heading:0},
      passenger:{position:[.35,.90,.20],heading:0}
    },
    tank:{commander:{position:[0,2.05,.15],heading:0}},
    boat:{driver:{position:[0,1.05,.15],heading:0}},
    jet:{pilot:{position:[0,1.47,0],heading:0}}
  };
  function definition(vehicle,slot){
    const table=anchors[vehicle?.type]||{};
    return table[slot]||table.driver||table.commander||table.pilot||{position:[0,vehicle?.seat??1,0],heading:0};
  }
  function anchor(vehicle,slot='driver'){
    const d=definition(vehicle,slot), basis=axes(vehicle.heading||0,vehicle.pitch||0,vehicle.roll||0);
    const position=local([vehicle.x,vehicle.y,vehicle.z],basis,d.position);
    return {position,basis,heading:(vehicle.heading||0)+(d.heading||0),slot};
  }
  root.AFSeats={anchors,definition,anchor};
})(globalThis);
