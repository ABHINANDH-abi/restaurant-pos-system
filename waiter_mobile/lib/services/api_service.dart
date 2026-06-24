import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiService {
  static String? _serverIp;
  static String? _token;
  static String? _activeStore = "Persian Qureshi Mandi - Kochi (HQ)";

  static Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _serverIp = prefs.getString("server_ip");
    _token = prefs.getString("token");
    _activeStore = prefs.getString("active_store") ?? "Persian Qureshi Mandi - Kochi (HQ)";
  }

  static String? get serverIp => _serverIp;
  static String? get token => _token;
  static String get activeStore => _activeStore ?? "Persian Qureshi Mandi - Kochi (HQ)";

  static String get baseUrl => 'http://$_serverIp:5000';

  static Future<void> saveServerIp(String ip) async {
    _serverIp = ip;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString("server_ip", ip);
  }

  static Future<void> saveToken(String token, Map<String, dynamic> user) async {
    _token = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString("token", token);
    await prefs.setString("user_data", jsonEncode(user));
  }

  static Future<void> logout() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove("token");
    await prefs.remove("user_data");
  }

  static Map<String, String> _headers() {
    return {
      'Content-Type': 'application/json',
      'x-store-name': activeStore,
      if (_token != null) 'Authorization': 'Bearer $_token',
    };
  }

  // Test connection to the server
  static Future<bool> testConnection(String ip) async {
    try {
      final response = await http
          .get(Uri.parse('http://$ip:5000/health'))
          .timeout(const Duration(seconds: 5));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return data['ok'] == true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  // Login waiter / cashier
  static Future<Map<String, dynamic>> login(String email, String password) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/auth/login'),
        headers: _headers(),
        body: jsonEncode({'email': email, 'password': password}),
      );

      final data = jsonDecode(response.body);
      if (response.statusCode == 200 && data['success'] == true) {
        await saveToken(data['token'], data['user']);
        return {'success': true, 'user': data['user']};
      }
      return {'success': false, 'message': data['message'] ?? 'Login failed'};
    } catch (e) {
      return {'success': false, 'message': 'Cannot reach the server. Check IP.'};
    }
  }

  // Fetch all tables
  static Future<List<dynamic>> fetchTables() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/tables'),
        headers: _headers(),
      );

      final data = jsonDecode(response.body);
      if (response.statusCode == 200 && data['success'] == true) {
        return data['tables'];
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  // Fetch all products / menu
  static Future<List<dynamic>> fetchProducts() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/products'),
        headers: _headers(),
      );

      final data = jsonDecode(response.body);
      if (response.statusCode == 200 && data['success'] == true) {
        return data['products'];
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  // Place order
  static Future<bool> placeOrder({
    required String tableNumber,
    required String section,
    required String orderType, // 'dine_in', 'takeaway'
    required List<Map<String, dynamic>> items,
    String? customerName,
    String? customerPhone,
    String? notes,
  }) async {
    try {
      final body = jsonEncode({
        'table_number': tableNumber,
        'section': section,
        'order_type': orderType,
        'customer_name': customerName ?? '',
        'customer_phone': customerPhone ?? '',
        'notes': notes ?? '',
        'items': items,
      });

      final response = await http.post(
        Uri.parse('$baseUrl/orders/create'),
        headers: _headers(),
        body: body,
      );

      final data = jsonDecode(response.body);
      return response.statusCode == 200 && data['success'] == true;
    } catch (_) {
      return false;
    }
  }
}
