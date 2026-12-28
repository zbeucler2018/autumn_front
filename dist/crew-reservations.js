/* Shared crew ownership policy for autonomous ground vehicles and aircraft. */
(function (root) {
  'use strict';

  const reservation = e => e?.aircraftSlotId ? { kind: 'aircraft', vehicleId: e.aircraftSlotId } : (e?.vehicleAssignment ? { kind: 'ground', vehicleId: e.vehicleAssignment.id } : null);

  function groundEligible(e, vehicle, options = {}) {
    if (!e || e.type !== 'soldier' || !e.alive || e.player || (e.vehicle && e.vehicle !== vehicle) || e.team !== vehicle.team) return false;
    if (e.vehicleAssignment && (!options.boarding || e.vehicleAssignment !== vehicle)) return false;
    if (e.aircraftSlotId || e.aircraft) return false;
    return e.availability !== 'assigned';
  }

  function aircraftEligible(e, vehicle) {
    if (!e || e.type !== 'soldier' || !e.alive || e.player || e.vehicle || e.team !== vehicle.team) return false;
    if (e.vehicleAssignment) return false;
    return !e.aircraftSlotId || e.aircraftSlotId === vehicle.id;
  }

  function reserveGround(e, vehicle) {
    if (!groundEligible(e, vehicle)) return false;
    e.vehicleAssignment = vehicle;
    return true;
  }

  function boardGround(e, vehicle) {
    if (!groundEligible(e, vehicle, { boarding: true })) return false;
    e.vehicle = vehicle;
    e.vehicleAssignment = null;
    return true;
  }

  function releaseGround(e, vehicle) {
    if (!e || (vehicle && e.vehicleAssignment && e.vehicleAssignment !== vehicle)) return false;
    if (!vehicle || e.vehicleAssignment === vehicle) e.vehicleAssignment = null;
    return true;
  }

  function reserveAircraft(e, vehicle) {
    if (!aircraftEligible(e, vehicle)) return false;
    e.aircraftSlotId = vehicle.id;
    return true;
  }

  function boardAircraft(e, vehicle) {
    if (!e || !vehicle || !e.alive || e.player || e.team !== vehicle.team || (e.vehicle && e.vehicle !== vehicle) || e.vehicleAssignment || (e.aircraftSlotId && e.aircraftSlotId !== vehicle.id) || (vehicle.occupant && vehicle.occupant !== e)) return false;
    e.vehicle = vehicle;
    e.aircraft = true;
    e.availability = 'assigned';
    e.aircraftSlotId = vehicle.id;
    return true;
  }

  function releaseAircraft(e, vehicle) {
    if (!e || (vehicle && e.aircraftSlotId && e.aircraftSlotId !== vehicle.id)) return false;
    if (!vehicle || e.aircraftSlotId === vehicle.id) e.aircraftSlotId = null;
    e.aircraft = false;
    if (!e.vehicle) e.availability = 'reserve';
    return true;
  }

  root.AFCrewReservations = {
    reservation,
    groundEligible,
    aircraftEligible,
    reserveGround,
    boardGround,
    releaseGround,
    reserveAircraft,
    boardAircraft,
    releaseAircraft
  };
})(globalThis);
