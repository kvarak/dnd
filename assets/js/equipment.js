///////////////////////////////////////
// Equipment Page - Google Sheets Data Loading with DataTables
// Fetches equipment data from Google Sheets (gviz endpoint), caches in
// localStorage and displays in searchable DataTable with column filters
// and anchor linking
///////////////////////////////////////

$(document).ready(function() {
  var tableContent = []

  // Cache settings (1 hour = 1 * 60 * 60 * 1000 milliseconds)
  var CACHE_DURATION = 1 * 60 * 60 * 1000;
  var CACHE_KEY = 'equipment_data_v2';
  var CACHE_TIMESTAMP_KEY = 'equipment_timestamp_v2';

  var SHEET_URL = 'https://docs.google.com/spreadsheets/d/1xUNZ5xcqvfepphKklfj4HQ3CbSyk342a3eIMTnSAKUY/gviz/tq?tqx=out:json&headers=1';

  // Parse Google gviz response into an array of row objects keyed by column label
  function parseGvizEquipment(text) {
    var json = JSON.parse(text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1));
    var labels = json.table.cols.map(function(col) { return col.label; });

    return json.table.rows.map(function(row) {
      var obj = {};
      labels.forEach(function(label, i) {
        if (!label) return;
        var cell = row.c[i];
        obj[label] = (cell && cell.v != null) ? String(cell.f || cell.v) : '';
      });
      return obj;
    }).filter(function(row) { return row['Item']; });
  }

  function isValidEquipmentData(data) {
    return Array.isArray(data) && data.length > 0 && data[0]['Item'];
  }

  function loadEquipment() {
    // Check if we have cached data and it's still valid
    var cachedData = localStorage.getItem(CACHE_KEY);
    var cacheTimestamp = localStorage.getItem(CACHE_TIMESTAMP_KEY);
    var now = new Date().getTime();

    var parsedData = null;
    if (cachedData && cacheTimestamp && (now - parseInt(cacheTimestamp)) < CACHE_DURATION) {
      try {
        parsedData = JSON.parse(cachedData);
      } catch (e) {
        parsedData = null;
      }
      // Discard corrupt or invalid cache entries
      if (!isValidEquipmentData(parsedData)) {
        parsedData = null;
        localStorage.removeItem(CACHE_KEY);
        localStorage.removeItem(CACHE_TIMESTAMP_KEY);
      }
    }

    if (parsedData) {
      // Use cached data
      document.getElementById("alert").innerHTML = 'Using cached equipment data. <button id="refresh-btn" class="btn btn-sm btn-outline-secondary ml-2">Refresh from Google Sheets</button>';
      processEquipmentData(parsedData);

      // Add refresh button functionality
      $('#refresh-btn').on('click', function() {
        localStorage.removeItem(CACHE_KEY);
        localStorage.removeItem(CACHE_TIMESTAMP_KEY);
        document.getElementById("alert").innerHTML = "Downloading fresh equipment data...";
        downloadEquipmentData();
      });
    } else {
      // Download fresh data
      document.getElementById("alert").innerHTML = "Downloading equipment data...";
      downloadEquipmentData();
    }
  }

  function downloadEquipmentData() {
    fetch(SHEET_URL)
      .then((res) => res.text())
      .then((text) => {
        var data = parseGvizEquipment(text);
        if (!isValidEquipmentData(data)) {
          console.error('Equipment sheet has no rows with an "Item" column. The header row (Item, Category, Price, Weight, Description) must be the first row of the sheet.');
          throw new Error("Unexpected data format from Google Sheets");
        }

        // Cache the downloaded data
        localStorage.setItem(CACHE_KEY, JSON.stringify(data));
        localStorage.setItem(CACHE_TIMESTAMP_KEY, new Date().getTime().toString());

        processEquipmentData(data);
      })
      .catch((error) => {
        document.getElementById("alert").innerHTML = "Error loading equipment: " + error.message;

        // Try to use cached data as fallback
        var cachedData = localStorage.getItem(CACHE_KEY);
        if (cachedData) {
          var parsedData = null;
          try {
            parsedData = JSON.parse(cachedData);
          } catch (e) {
            parsedData = null;
          }
          if (isValidEquipmentData(parsedData)) {
            document.getElementById("alert").innerHTML += " Using cached data as fallback.";
            processEquipmentData(parsedData);
          }
        }
      });
  }

  function processEquipmentData(data) {
    tableContent = []; // Clear existing content

    data.forEach((row) => {
      var weight = (row['Weight']) ? row['Weight'] : '-'
      var description = (row['Description']) ? row['Description'] : '-'
      // Generate anchor ID for deep linking
      var itemAnchor = row['Item'].replace(/[^a-zA-Z0-9\s-]/g, '')
                                  .trim()
                                  .toLowerCase()
                                  .replace(/\s+/g, '-');
      var itemWithAnchor = '<a class="internal-link" name="' + itemAnchor + '">' + row['Item'] + '</a>';
      tableContent.push([itemWithAnchor,row['Category'],row['Price'],weight,description]);
    });

    document.getElementById("alert").innerHTML = "Imported " + data.length + " items.";

    var contentTable = $('#contentTable').DataTable({
      data: tableContent,
      order: [[0, 'desc']],
      ordering: false,
      lengthMenu: [[ 25, 50, 100, -1], [25, 50, 100, "All"]],
      iDisplayLength: -1,
      aoColumnDefs: [{ sClass: "td-nobreak",
                        aTargets: [ 0,2 ] },
                      { sClass: "td-center",
                        aTargets: [ 2,3 ] }],
      columns: [{ title: 'Item'},
                { title: 'Category'},
                { title: 'Price'},
                { title: 'Weight'},
                { title: 'Description'}],
      dom:  "<'row'<'col-sm-12'f>>" +
            "<'row'<'col-sm-12'tr>>" +
            "<'row'<'col-sm-12'i>>"
    });

    // Create search box on each column
    $('#contentTable thead tr').clone(true).appendTo( '#contentTable thead' );
    $('#contentTable thead tr:eq(1) th').each( function (i) {
      var title = $(this).text();
      $(this).html( '<div class="input-group"><input type="text" class="form-control input-sm" placeholder="Search" /></div>' );

      $( 'input', this ).on( 'keyup change', function () {
        if ( contentTable.column(i).search() !== this.value ) {
          contentTable
            .column(i)
            .search( this.value )
            .draw();
        }
      });

      $( 'input', this ).on( 'click', function (e) {
        e.stopPropagation();
      });
    });

    // Pre-filter the Category column from ?category=... (exact, case-insensitive match)
    var categoryParam = new URLSearchParams(window.location.search).get('category');
    if (categoryParam) {
      var escapedCategory = categoryParam.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      contentTable.column(1).search('^' + escapedCategory + '$', true, false).draw();
      $('#contentTable thead tr:eq(1) th').eq(1).find('input').val(categoryParam.trim());
    }

    // Scroll to anchor after data loads and table is drawn
    if (window.location.hash) {
      setTimeout(function() {
        var target = document.querySelector('a[name="' + window.location.hash.substring(1) + '"]');
        if (target) {
          // Show all items in table to ensure target is visible
          contentTable.page.len(-1).draw();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 200);
    }
  }

  // Initialize equipment loading
  loadEquipment();
});
