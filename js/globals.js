// Классический скрипт (НЕ модуль). Загружается ДО main.js.
// var на верхнем уровне = свойство window => доступно из любого ES-модуля как bare identifier.

window.onerror = function(msg, url, line) { alert("ОШИБКА:\n" + msg + "\nСтрока: " + line); return false; };

var currentUser = null;
var globalNewsData = [];
var globalPublicDocs = {};
var allUsersData = {};
var orgStructureData = {};
var activePersonnelData = {};
var archivePersonnelData = {};
var currentViewingUid = null;
var currentViewingIsArchive = false;
var currentPersonnelTab = 'active';
var fouoEventsData = {};
var fouoVehiclesData = {};
var editingVehicleId = null;
