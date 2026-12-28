/* Authored vehicle seat anchors. Local offsets are measured from each vehicle
 * root and transformed by the complete vehicle attitude, including suspension
 * pitch and roll. */
(function(root){
  'use strict';
  const anchors={
    jeep:{
      // Pelvis targets sit just above the authored cushion and ahead of the
      // backrest; driving-clip boots then land in the footwell.
      driver:{position:[-.40,1.05,.05],heading:0},
      passenger:{position:[.40,1.05,.05],heading:0}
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
  function characterOrigin(seat,pelvis){return local(seat.position,seat.basis,[-pelvis[0],-pelvis[1],-pelvis[2]]);}
  root.AFSeats={anchors,definition,anchor,characterOrigin};
})(globalThis);
