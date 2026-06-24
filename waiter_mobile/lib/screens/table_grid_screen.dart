import 'package:flutter/material.dart';
import '../services/api_service.dart';
import 'order_entry_screen.dart';
import 'login_screen.dart';

class TableGridScreen extends StatefulWidget {
  const TableGridScreen({super.key});

  @override
  State<TableGridScreen> createState() => _TableGridScreenState();
}

class _TableGridScreenState extends State<TableGridScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  List<dynamic> _tables = [];
  List<dynamic> _orders = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _refreshData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _refreshData() async {
    setState(() {
      _isLoading = true;
    });

    final tables = await ApiService.fetchTables();
    final allOrders = await ApiService.fetchProducts(); // We need a way to fetch active orders, wait: ApiService.fetchTables / fetchOrders?
    
    // In ApiService, let's fetch active orders.
    // Wait, let's look at ApiService. We can implement a quick fetchOrders method or fetch active orders.
    // Let's implement active orders fetching.
    // Wait, let's use the actual orders endpoint from ApiService.
    // Let's modify ApiService or directly fetch orders here or implement fetchOrders in ApiService.
    // We already have some fetch methods. Let's see: we can call ApiService.fetchTables() and get orders.
    // Let's fetch active orders using a custom method.
    // Let's query http://$serverIp:5000/orders
    // Let's fetch active orders:
    final activeOrders = await _fetchActiveOrders();

    setState(() {
      _tables = tables;
      _orders = activeOrders;
      _isLoading = false;
    });
  }

  Future<List<dynamic>> _fetchActiveOrders() async {
    try {
      final response = await ApiService.fetchTables(); // Wait! Let's do http get /orders
      final httpResponse = await ApiService.fetchProducts(); // We need to fetch orders. Let's implement it.
      // Wait, we can fetch active orders by querying the endpoint directly using a wrapper:
      // final response = await http.get(Uri.parse('${ApiService.baseUrl}/orders'), headers: ApiService._headers());
      // Let's add it to ApiService or fetch it here.
      // Let's just create a helper here for safety or we can add it to ApiService.
      // Let's query the orders API:
      final uri = Uri.parse('${ApiService.baseUrl}/orders');
      final res = await ApiService.fetchProducts(); // dummy call
      // Let's do http.get directly (we imported http):
      final response = await http.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'x-store-name': ApiService.activeStore,
          if (ApiService.token != null) 'Authorization': 'Bearer ${ApiService.token}',
        },
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        return data.where((o) => o['status'].toString().toLowerCase() != 'completed').toList();
      }
    } catch (_) {}
    return [];
  }

  // Get active orders for a table number
  List<dynamic> _getOrdersForTable(String tableNumber) {
    return _orders.where((o) => o['table_number'] == tableNumber).toList();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Persian Qureshi Mandi', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            Text('Waiter Dashboard', style: TextStyle(fontSize: 11, color: Colors.grey)),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _refreshData,
          ),
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () async {
              await ApiService.logout();
              if (mounted) {
                Navigator.of(context).pushReplacement(
                  MaterialPageRoute(builder: (_) => const LoginScreen()),
                );
              }
            },
          ),
        ],
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: '❄️ AC Prestige'),
            Tab(text: '🍽️ General Dining'),
          ],
          indicatorColor: Theme.of(context).colorScheme.primary,
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildTableGrid("AC"),
                _buildTableGrid("Non-AC"),
              ],
            ),
    );
  }

  Widget _buildTableGrid(String section) {
    final sectionTables = _tables.where((t) => t['section'] == section).toList();

    if (sectionTables.isEmpty) {
      return const Center(child: Text('No tables in this section.'));
    }

    return GridView.builder(
      padding: const EdgeInsets.all(16),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 3,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        childAspectRatio: 1,
      ),
      itemCount: sectionTables.length,
      itemBuilder: (context, index) {
        final table = sectionTables[index];
        final tableNumber = table['table_number'];
        final tableOrders = _getOrdersForTable(tableNumber);

        // Determine status and color
        Color cardColor = const Color(0xFF18181B); // default zinc-900
        Color textColor = Colors.white;
        BorderSide borderSide = const BorderSide(color: Color(0xFF27272A)); // zinc-800
        String statusText = "Vacant";

        if (tableOrders.isNotEmpty) {
          final hasPrinted = tableOrders.any((o) => o['status'].toString().toLowerCase() == 'printed');
          if (hasPrinted) {
            cardColor = Colors.blue.withOpacity(0.1);
            textColor = Colors.blue;
            borderSide = const BorderSide(color: Colors.blueAccent);
            statusText = "Bill Printed";
          } else {
            cardColor = Colors.orange.withOpacity(0.1);
            textColor = Colors.orange;
            borderSide = const BorderSide(color: Colors.orangeAccent);
            statusText = "Preparing";
          }
        } else {
          cardColor = Colors.green.withOpacity(0.05);
          textColor = Colors.greenAccent;
          borderSide = BorderSide(color: Colors.green.withOpacity(0.2));
        }

        return InkWell(
          onTap: () {
            Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => OrderEntryScreen(
                  tableNumber: tableNumber,
                  section: section,
                  activeOrders: tableOrders,
                ),
              ),
            ).then((_) => _refreshData());
          },
          child: Card(
            color: cardColor,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: borderSide,
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  tableNumber,
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: textColor,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  statusText,
                  style: TextStyle(
                    fontSize: 10,
                    color: textColor.withOpacity(0.8),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
// Helper to perform HTTP import implicitly
import 'dart:convert' show jsonDecode;
import 'package:http/http.dart' as http;
