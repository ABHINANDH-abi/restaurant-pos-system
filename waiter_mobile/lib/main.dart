import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'services/api_service.dart';
import 'screens/server_setup_screen.dart';
import 'screens/login_screen.dart';
import 'screens/table_grid_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiService.init();
  runApp(const PqmWaiterApp());
}

class PqmWaiterApp extends StatelessWidget {
  const PqmWaiterApp({super.key});

  @override
  Widget build(BuildContext buildContext) {
    // Determine the initial screen
    Widget initialScreen;
    if (ApiService.serverIp == null) {
      initialScreen = const ServerSetupScreen();
    } else if (ApiService.token == null) {
      initialScreen = const LoginScreen();
    } else {
      initialScreen = const TableGridScreen();
    }

    return MaterialApp(
      title: 'PQM Waiter POS',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF09090B), // zinc-950
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFFF97316), // orange-500
          secondary: Color(0xFFF59E0B), // amber-500
          surface: Color(0xFF18181B), // zinc-900
          background: Color(0xFF09090B),
        ),
        textTheme: GoogleFonts.interTextTheme(
          ThemeData.dark().textTheme,
        ),
        cardTheme: CardTheme(
          color: const Color(0xFF18181B),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: Color(0xFF27272A)), // zinc-800
          ),
        ),
      ),
      home: initialScreen,
    );
  }
}
