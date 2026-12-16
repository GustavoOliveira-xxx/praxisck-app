import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int altura = sc.nextInt();
        for (int linha = 1; linha <= altura; linha++) {
            System.out.println(linha);
        }
    }
}
