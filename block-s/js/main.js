// The same address serves the iPad and, with the code it shows, the phones around it.
import '../../js/no-zoom.js';
import(/[?&]tel=[A-Z0-9]{8}\.[0-9a-f]+/.test(location.search) ? './phone.js' : './app.js');
