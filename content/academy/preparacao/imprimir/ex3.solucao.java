public class Main {
    public static void main(String[] args) {
        String produto = "Café";
        int quantidade = 3;
        double preco = 4.5;
        // %d recebe quantidade, %s recebe produto, %.2f recebe o total
        System.out.printf("%d x %s = R$ %.2f%n", quantidade, produto, quantidade * preco);
    }
}
